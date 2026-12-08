import assert from "node:assert/strict";
import { access, constants, readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

/* The manifest, the image fragment the daemon has to accept, and the vendored VM build bin/winvm depends on. */

const url = (path) => new URL(path, import.meta.url);
const read = (path) => readFile(url(`../${path}`), `utf8`);
const manifest = JSON.parse(await read(`intentic-extension.json`));
const fragment = await read(manifest.contributes.environment.fragment);

const invalidFragmentLine = (content) => {
    let continued = false;
    for (const raw of content.split(`\n`)) {
        const line = raw.trim();
        const wasContinued = continued;
        continued = line.endsWith(`\\`);
        if (line === `` || line.startsWith(`#`) || wasContinued) {
            if (line.includes(`intentic:runtime`)) {
                return raw;
            }
            continue;
        }
        if (!/^(run|env)\s/i.test(line) || line.includes(`intentic:runtime`)) {
            return raw;
        }
    }
    return undefined;
};

/** Each RUN instruction with its continuation lines joined. */
const runs = (content) => {
    const found = [];
    let current;
    for (const raw of content.split(`\n`)) {
        const line = raw.trim();
        if (current === undefined && /^RUN\s/.test(line)) {
            current = line;
        } else if (current !== undefined) {
            current += `\n${line}`;
        }
        if (current !== undefined && !line.endsWith(`\\`)) {
            found.push(current);
            current = undefined;
        }
    }
    return found;
};

test(`the manifest declares the three contributions this extension is made of, and no UI`, () => {
    assert.equal(manifest.publisher, `intentic`);
    assert.equal(manifest.name, `windows-apps`);
    assert.deepEqual(Object.keys(manifest.contributes).sort(), [`agent`, `bin`, `environment`]);
    assert.equal(manifest.entry, undefined);
    assert.equal(manifest.permissions, undefined);
});

test(`the image fragment is RUN/ENV only, so the daemon will accept it`, () => {
    assert.equal(invalidFragmentLine(fragment), undefined);
});

test(`the fragment check is real: it rejects what the daemon rejects`, () => {
    assert.ok(invalidFragmentLine(`FROM debian:trixie\nRUN echo hi`) !== undefined);
    assert.ok(invalidFragmentLine(`COPY x /x`) !== undefined);
    assert.ok(invalidFragmentLine(`# intentic:runtime --privileged`) !== undefined);
    assert.equal(invalidFragmentLine(`RUN apt-get update \\\n    && apt-get install -y wine`), undefined);
});

test(`every RUN uses the apt cache mounts the image build shares`, () => {
    const blocks = runs(fragment);
    assert.ok(blocks.length >= 3);
    for (const block of blocks) {
        assert.match(block, /--mount=type=cache,target=\/var\/cache\/apt,sharing=locked/);
        assert.match(block, /--mount=type=cache,target=\/var\/lib\/apt\/lists,sharing=locked/);
    }
});

test(`every download in the fragment is checked against a pinned SHA-256`, () => {
    const targets = [...fragment.matchAll(/curl -fsSL \S+ -o (\S+);/g)].map((match) => match[1].replaceAll(`"`, ``));
    assert.ok(targets.length >= 4, `found ${targets.length} downloads`);
    for (const target of targets) {
        const escaped = target.replace(/[$.*+?^{}()|[\]\\/]/g, `\\$&`);
        assert.match(fragment, new RegExp(`[0-9a-f]{64}  ${escaped}`), `${target} has a pinned hash`);
    }
    assert.match(fragment, /sha256sum -c -/);
});

test(`Wine is pinned to one WineHQ release, both halves, and the 32-bit architecture is on`, () => {
    assert.match(fragment, /dpkg --add-architecture i386/);
    assert.match(fragment, /wine=\d+\.\d+\.\d+\.\d+~trixie-\d+;/);
    for (const name of [`winehq-stable`, `wine-stable`, `wine-stable-amd64`, `wine-stable-i386:i386`]) {
        assert.ok(fragment.includes(`"${name}=$wine"`), name);
    }
    // i386 Mesa must match the amd64 Mesa already installed, version for version.
    assert.match(fragment, /\$p:amd64\$\{v:\+=\$v\} \$p:i386\$\{v:\+=\$v\}/);
    assert.match(fragment, /mesa-vulkan-drivers/);
    assert.match(fragment, /freerdp3-sdl/);
    assert.match(fragment, /freerdp3-x11/);
    assert.match(fragment, /Winetricks\/winetricks\/\d{8}\//);
    assert.match(fragment, /umu=\d+\.\d+\.\d+;/);
});

test(`Steam is not in the image: games steam fetches it on demand`, () => {
    for (const block of runs(fragment)) {
        assert.doesNotMatch(block, /steam/i);
    }
});

test(`the launcher reads winapp's entries from the workspace after a rebuild, where bin/winapp writes them`, async () => {
    assert.match(fragment, /^ENV XDG_DATA_DIRS=\$\{XDG_DATA_DIRS:-\/usr\/local\/share:\/usr\/share\}:\/work\/\.intentic\/local\/windows-apps\/share$/m);
    assert.match(await read(`lib/common.mjs`), /join\(workspaceRoot\(\), "\.intentic", "local", "windows-apps"\)/);
    assert.match(fragment, /^ENV WINDOWS_APPS_LAYER=1$/m);
});

test(`the CLIs the manifest puts on the agent's PATH are executable`, async () => {
    for (const name of [`winapp`, `games`, `winvm`]) {
        await access(url(`../${manifest.contributes.bin}/${name}`), constants.X_OK);
    }
});

test(`the agent plugin is a plugin the SDK's loader recognises, with the skill`, async () => {
    const descriptor = JSON.parse(await read(`${manifest.contributes.agent.path}/.claude-plugin/plugin.json`));
    assert.equal(descriptor.name, `windows-apps`);
    assert.ok(descriptor.description.length > 0);
    const skill = await read(`${manifest.contributes.agent.path}/skills/windows-apps/SKILL.md`);
    assert.match(skill, /^---\nname: windows-apps\ndescription: /);
    for (const tool of [`winapp`, `games`, `winvm`]) {
        assert.match(skill, new RegExp(`${tool} doctor`));
    }
    // The rules that are not obvious from the help text.
    assert.match(skill, /VMware Tools for Windows installer must come from the user/);
    assert.match(skill, /--ignore-gpu-blocklist/);
    assert.match(skill, /anti-cheat/);
    assert.match(skill, /dotnet48/);
    assert.match(skill, /VKD3D/);
});

test(`the vendored VM build records its upstream commit and ships both licences`, async () => {
    const upstream = await read(`vm/UPSTREAM.md`);
    assert.match(upstream, /winvm-graphics/);
    assert.match(upstream, /`[0-9a-f]{40}`/, `the provenance must pin a commit, not a branch`);
    assert.match(await read(`vm/LICENSE.winvm-graphics`), /MIT License/);
    assert.match(await read(`vm/vmvga/patches/NOTICE`), /GPL-2\.0-or-later/);
    assert.match(await read(`vm/vmvga/patches/COPYING`), /GNU GENERAL PUBLIC LICENSE\s+Version 2/);
});

test(`the QEMU patches are separate files the Dockerfile applies, kept byte for byte`, async () => {
    const patches = (await readdir(url(`../vm/vmvga/patches/`))).filter((name) => name.endsWith(`.patch`));
    assert.ok(patches.length >= 8, `${patches.length} patches`);
    for (const name of patches) {
        assert.match(await read(`vm/vmvga/patches/${name}`), /^(diff|---|From|Subject|Index)/m, name);
    }
    const dockerfile = await read(`vm/vmvga/Dockerfile`);
    assert.match(dockerfile, /^COPY patches \/tmp\/local-patches$/m);
    assert.match(dockerfile, /for patch in \/tmp\/local-patches\/\*\.patch/);
    // Git must not touch their line endings, nor the guest script's CRLF.
    const attributes = await read(`.gitattributes`);
    assert.match(attributes, /^vm\/vmvga\/patches\/\*\.patch -text/m);
    assert.match(attributes, /^\*\.ps1 text eol=crlf$/m);
});

test(`the Dockerfile's pins are where bin/winvm reads them: base images by digest, sources by commit`, async () => {
    const dockerfile = await read(`vm/vmvga/Dockerfile`);
    const base = /^ARG DOCKUR_BASE="(dockurr\/windows:[\d.]+@sha256:[0-9a-f]{64})"$/m.exec(dockerfile)?.[1];
    assert.ok(base !== undefined, `DOCKUR_BASE pinned by digest`);
    assert.ok((await read(`vm/UPSTREAM.md`)).includes(base), `UPSTREAM.md names the same base`);
    assert.match(dockerfile, /^ARG QEMU_BUILDER_BASE="[^"]+@sha256:[0-9a-f]{64}"$/m);
    for (const ref of [`QEMU_WINDOWS_REF`, `QEMU_VMVGA_REF`, `SVGA_VGPU_REF`, `QEMU_HELIOS_COMMIT`]) {
        assert.match(dockerfile, new RegExp(`^ARG ${ref}="[0-9a-f]{40}"$`, `m`), ref);
    }
    // bin/winvm parses the same line to run stock dockur for --no-gpu.
    assert.match(await read(`bin/winvm`), /ARG DOCKUR_BASE=/);
});

test(`winvm never downloads the VMware Tools installer: its licence forbids redistribution`, async () => {
    for (const path of [`bin/winvm`, `lib/common.mjs`, `environment/Dockerfile`, `vm/vmvga/Dockerfile`]) {
        assert.doesNotMatch(await read(path), /https?:\/\/[^\s"'`]*(vmware|broadcom)/i, path);
    }
});

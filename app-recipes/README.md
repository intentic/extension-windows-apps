# App recipes

One JSON file for each Windows app, game or store this extension offers: what it is, how it runs without Windows, the installer it is pinned to and what a run of it showed. It holds no program. The format is Intentic's own, shared with the [apps a sandbox offers itself](https://github.com/intentic/intentic/tree/main/_sandbox/sandbox/app-recipes).

## Rules

- The schema is `AppRecipeSchema` in `@intentic/sandbox-contract/schemas/app-recipe`, with every field explained. `src/recipes.test.ts` refuses a field it does not have.
- An id is shared with every other source of apps. Spell it as Intentic's own recipes do (`discord`, `putty`), or one app is listed twice.
- `installer` is pinned: an address, a version and the SHA-256 of the exact file that was tried. `winapp get <id>` checks it before anything runs.
- `silentArgs` says how the installer runs. Without it a person clicks through it, so the Apps view offers its window. With a list of switches (`/S`, `/qn`) it runs unattended. An empty list is an installer that needs no switch.
- `checked` says what somebody saw in a run on one kind of host, never more. The latest run on a host is the verdict there, and a host with none is untested. A run that did not simply work says why in its `note`, which the Apps view shows.
- `protondb` is what others report of a Steam game. The Apps view shows it for a game nobody tried here, and it never counts as a verdict.
- A build's own `note` is for whoever tries it or changes the recipe next. Nobody else sees it.
- `mark.slug` is one [Simple Icons](https://simpleicons.org) has. Set `dark` where white does not read on the colour; the tests say where. Pictures beside a recipe are not read here.

## Refreshing them

`node scripts/refresh-recipes.mjs` moves each installer to winget's current version and updates ProtonDB's ratings, and [catalog.yml](../.github/workflows/catalog.yml) runs it every night and opens a pull request. It writes only the files that changed. A moved pin keeps its runs, so try the app again before merging it.

Where winget has only an installer and the recipe takes the project's ZIP from GitHub instead (AutoHotkey), the version is winget's, the ZIP is the same one of that release, and `silentArgs` stay as they are.

## Where the facts are from

| Source | What | Licence |
| --- | --- | --- |
| Intentic | The runs in `checked`, each by hand on Intentic's own sandboxes | Proprietary |
| [winget-pkgs](https://github.com/microsoft/winget-pkgs) | Installer addresses, SHA-256 pins and versions | MIT, Copyright (c) Microsoft Corporation |
| [ProtonDB](https://www.protondb.com) ([its data](https://github.com/bdefore/protondb-data)) | Tiers and report counts in `protondb` | Open Database License (ODbL 1.0), contents under DbCL 1.0. Tiers also follow ProtonDB's public summaries API, which publishes no licence |
| [Steam](https://store.steampowered.com) | Game titles and app numbers, which are Valve's. Steam is a trademark of Valve Corporation | Steam Subscriber Agreement |

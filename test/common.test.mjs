import assert from "node:assert/strict";
import { test } from "node:test";
import { runAsync } from "../lib/common.mjs";

/* lib/common.mjs: what a run answers when it cannot start. */

test(`runAsync answers 127 when spawn refuses its arguments, instead of throwing past the caller's results line`, async () => {
    assert.deepEqual(await runAsync(process.execPath, [`a\0b`]), { code: 127, signal: null });
    assert.deepEqual(await runAsync(`/nonexistent/program`, []), { code: 127, signal: null });
});

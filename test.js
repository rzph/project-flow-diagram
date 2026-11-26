// project-flow-diagram — pipeline tests. Plain node + assert, no dependencies
// (engines: node >= 14). Run: npm test. Guards the worked example against
// drift: fails if example.html no longer matches a fresh render of flow.json.
"use strict";
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { render } = require("./render.js");

const root = __dirname;
const flow = JSON.parse(fs.readFileSync(path.join(root, "flow.json"), "utf8"));
const out = render(flow);

// --- Row extents of the worked example (derived, never hand-placed) --------
const expectedExtents = {
  materials: [1, 6], admin: [7, 8], approval: [7, 8],
  strip: [1, 8], skim: [1, 8], dry: [1, 8], sand: [1, 8], paint: [1, 8],
  inspection: [1, 8], wallpaper: [1, 5], skirting: [6, 8], acceptance: [1, 8],
};
for (const [id, ext] of Object.entries(expectedExtents))
  assert.deepStrictEqual([...out.extent.get(id)], ext, `extent of ${id}`);
assert.strictEqual(out.maxRow, 8);
assert(out.html.includes("repeat(8,52px)"), "grid rows unchanged");

// --- Derived critical path and header total (hours weights, waits included)
assert.deepStrictEqual([...out.crit].sort(),
  ["acceptance", "approval", "dry", "inspection", "paint", "sand", "skim", "strip", "wallpaper"],
  "crit = longest max-hours chain, materials/admin/skirting excluded");
assert.deepStrictEqual(out.total, [93, 97]);
assert(out.html.includes("Total: 93–97 h"), "header shows the derived total");
assert.strictEqual(out.html.split("left to right").length - 1, 1,
  "reading note appears once, carried by spec.meta (renderer appends nothing)");

// --- Milestone plumbing ----------------------------------------------------
assert(/class="block milestone crit"/.test(out.html), "milestone block classes");
const flagAt = out.html.indexOf("⚑ Paint inspected");
assert.ok(flagAt > 0, "milestone renders its flag title");
const msDiv = out.html.slice(out.html.lastIndexOf("<div", flagAt), out.html.indexOf("</div>", flagAt));
assert(!msDiv.includes('class="dur"'), "milestone carries no duration chip");
assert.strictEqual(out.html.split("<td>—</td>").length - 1, 1, "table shows — for the milestone duration only");

// --- Header meta is fully spec-owned ---------------------------------------
const bare = render({ title: "T", meta: "Total: {total} · uniquement le méta du spec",
  blocks: [{ id: "a", col: 1, type: "task", title: "A", hours: [4, 4] }] });
assert(bare.html.includes('<p class="meta">Total: 4 h · uniquement le méta du spec</p>'),
  "min = max renders a single value, and nothing is appended to spec.meta");
assert(!bare.html.includes("Reads left to right"), "no hardcoded note leaks into other specs");

// --- Bad specs throw (same `${id}:` messages as the CLI) --------------------
const throws = (spec, re) => {
  try { render(spec); assert.fail(`expected render to throw matching /${re}/`); }
  catch (e) { if (e.code === "ERR_ASSERTION") throw e; assert.match(e.message, re); }
};
const B = (id, col, extra) => Object.assign({ id, col, type: "task", title: id }, extra);
const spec = blocks => ({ title: "T", meta: "m", blocks });

throws(spec([B("a", 2, { covers: ["ghost"] })]), /a: covers unknown block "ghost"/);
throws(spec([B("a", 1), B("b", 1, { covers: ["a"] })]), /b: covers "a" which is not strictly to its left/);
throws(spec([B("a", 2), B("b", 1, { covers: ["a"] })]), /b: covers "a" which is not strictly to its left/);
throws(spec([B("a", 1, { rows: [1, 2] }), B("b", 1, { rows: [2, 3] })]),
  /b: rows 2-3 overlap rows 1-2 in column 1/);
throws(spec([B("a", 1, { hours: [4, 2] })]), /a: hours must be/);
throws(spec([B("a", 1, { hours: "3" })]), /a: hours must be/);
// inputs carry no duration: declared hours are refused loudly, not dropped
throws(spec([{ id: "in", col: 0, type: "input", items: [{ qty: "1", label: "x" }], hours: [10, 10] }]),
  /in: inputs carry no hours/);
throws(spec([{ id: "in", col: 0, type: "input", items: [{ qty: "1", label: "x" }], hours: [4, 2] }]),
  /in: hours must be/);
// type is a validated contract: a typo cannot fall back to a plain task
throws(spec([{ id: "a", col: 1, type: "tsak", title: "A" }]), /a: unknown type "tsak"/);
throws(spec([{ id: "m", col: 1, type: "milenstone", title: "M" }]), /m: unknown type "milenstone"/);

// an input may declare covers (mid-flow procured resources): its hull extent
// must stay finite — the round-2 type exemption made this path reachable, and
// a NaN extent would poison maxRow and the whole grid.
const inHull = render({ title: "T", meta: "m", blocks: [
  { id: "in", col: 0, type: "input", items: [{ qty: "1", label: "x" }, { qty: "2", label: "y" }] },
  { id: "mid", col: 1, type: "task", title: "M", covers: ["in"] },
  { id: "in2", col: 2, type: "input", items: [{ qty: "3", label: "z" }], covers: ["mid"] },
] });
assert.deepStrictEqual([...inHull.extent.get("in2")], [1, 2],
  "input in the hull branch gets a finite, floor-respecting extent");
assert(!inHull.html.includes("NaN"), "no NaN leaks into the rendered grid");

// {total} without any declared hours fails loudly
throws({ title: "T", meta: "Total: {total}", blocks: [B("a", 1)] }, /\{total\} but no block declares hours/);

// milestone without constraints renders slim content
const bareM = render(spec([{ id: "m", col: 1, type: "milestone", title: "M" }]));
assert(bareM.html.includes("⚑ M") && !bareM.html.includes("<p></p>"));

// --- CLI guards: committed example.html is byte-identical to a fresh render
const committed = fs.readFileSync(path.join(root, "example.html"), "utf8");
const tmp = path.join(os.tmpdir(), `pfd-test-${process.pid}.html`);
const toFile = spawnSync(process.execPath, ["render.js", "flow.json", tmp], { cwd: root });
assert.strictEqual(toFile.status, 0, String(toFile.stderr));
assert.strictEqual(fs.readFileSync(tmp, "utf8"), committed,
  "example.html drifted from flow.json — regenerate: node render.js flow.json example.html");
fs.unlinkSync(tmp);
const toStdout = spawnSync(process.execPath, ["render.js", "flow.json"], { cwd: root, encoding: "utf8" });
assert.strictEqual(toStdout.status, 0, String(toStdout.stderr));
assert.strictEqual(toStdout.stdout, committed, "stdout default must be byte-identical to file output");

console.log("OK: render pipeline tests passed");

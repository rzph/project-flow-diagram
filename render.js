#!/usr/bin/env node
// project-flow-diagram renderer — the single source of truth pipeline.
// A flow spec declares blocks and their dependencies (covers); this script
// derives every block's row extent from those dependencies, validates the
// left-to-right rules, derives the longest `covers` chain weighted by the
// blocks' `hours`, and emits a self-contained HTML diagram plus an accessible
// table. Spans, crit markings and the header total are never hand-computed, and no
// user-visible text is hardcoded here: every word of the header comes from the
// spec (`spec.meta`, with the derived total substituted for its `{total}`
// placeholder), so the output language follows the spec.
// Usage: node render.js [spec.json] [output.html]  (output defaults to stdout)
"use strict";
const fs = require("fs");

const MIN_ROWS = { task: 2, wait: 2, final: 2, milestone: 1 }; // legibility floor per block

function render(spec) {
  const byId = new Map(spec.blocks.map(b => [b.id, b]));

  // --- 1. Row assignment: covers hull, else explicit rows, else stack -------
  const extent = new Map();   // id -> [startRow, endRow]
  const usedRows = new Map(); // col -> [[start, end], ...]
  const cursor = new Map();   // col -> next free row
  const overlap = (a, b) => a[0] <= b[1] && b[0] <= a[1];

  function claim(b, start, end) {
    for (const r of usedRows.get(b.col) || [])
      if (overlap(r, [start, end]))
        throw new Error(`${b.id}: rows ${start}-${end} overlap rows ${r[0]}-${r[1]} in column ${b.col}`);
    usedRows.set(b.col, [...(usedRows.get(b.col) || []), [start, end]]);
    cursor.set(b.col, Math.max(cursor.get(b.col) || 1, end + 1));
    extent.set(b.id, [start, end]);
  }

  for (const b of [...spec.blocks].sort((a, c) => a.col - c.col)) {
    if (b.type !== "input" && !MIN_ROWS[b.type])
      throw new Error(`${b.id}: unknown type "${b.type}"`);
    for (const id of b.covers || []) {
      const dep = byId.get(id);
      if (!dep) throw new Error(`${b.id}: covers unknown block "${id}"`);
      if (dep.col >= b.col) throw new Error(`${b.id}: covers "${id}" which is not strictly to its left`);
    }
    // Legibility floor, shared by both branches: an input is as tall as its
    // item list, every other type takes its MIN_ROWS entry (type-checked above).
    const floor = b.type === "input" ? b.items.length : MIN_ROWS[b.type];
    let start, end;
    if (b.rows) {                       // explicit split of a parent band
      [start, end] = b.rows;
    } else if (b.covers && b.covers.length) { // dependency extent = union hull
      const spans = b.covers.map(id => extent.get(id));
      start = Math.min(...spans.map(s => s[0]));
      end = Math.max(start + floor - 1, ...spans.map(s => s[1]));
    } else {                            // fresh branch: stack on next free rows
      start = cursor.get(b.col) || 1;
      end = start + floor - 1;
    }
    claim(b, start, end);
  }

  const maxRow = Math.max(...[...extent.values()].map(e => e[1]));

  // --- 2. Derived longest chain: crit marking + header total (waits incl.) --
  // Nodes: non-input blocks (inputs carry no duration). Edges: covers.
  // Weight: a block's `hours: [min, max]`; blocks without hours weigh 0, so
  // zero-duration milestones ride chains for free.
  const weights = new Map(); // id -> [min, max] hours
  let anyHours = false;
  for (const b of spec.blocks) {
    if (b.hours == null) continue;
    if (!Array.isArray(b.hours) || b.hours.length !== 2 || !b.hours.every(Number.isFinite) || b.hours[0] > b.hours[1])
      throw new Error(`${b.id}: hours must be [min, max] numbers with min ≤ max`);
    if (b.type === "input") throw new Error(`${b.id}: inputs carry no hours`);
    weights.set(b.id, b.hours); anyHours = true;
  }
  // Column order is a valid topological order of the covers DAG: a cover is
  // always strictly to the left, and same-column blocks cannot cover each other.
  const order = spec.blocks.filter(b => b.type !== "input").sort((a, c) => a.col - c.col);
  const preds = new Map(); // id -> non-input covers
  const succs = new Map(); // id -> non-input blocks covering it
  for (const b of order) {
    if (!weights.has(b.id)) weights.set(b.id, [0, 0]);
    const ps = (b.covers || []).filter(id => byId.get(id).type !== "input");
    preds.set(b.id, ps);
    for (const p of ps) succs.set(p, [...(succs.get(p) || []), b.id]);
  }
  const fwd = [new Map(), new Map()]; // per bound: id -> longest chain ending at id
  for (const b of order) {
    const w = weights.get(b.id);
    for (const k of [0, 1]) {
      let best = 0;
      for (const p of preds.get(b.id)) best = Math.max(best, fwd[k].get(p));
      fwd[k].set(b.id, best + w[k]);
    }
  }
  const total = [0, 1].map(k => order.reduce((m, b) => Math.max(m, fwd[k].get(b.id)), 0));
  const crit = new Set(); // every block on a maximum-hours chain; ties all marked
  if (anyHours) {
    const suffix = new Map(); // id -> longest chain starting at id, by max hours
    for (const b of [...order].reverse()) {
      let best = 0;
      for (const s of succs.get(b.id) || []) best = Math.max(best, suffix.get(s));
      suffix.set(b.id, best + weights.get(b.id)[1]);
    }
    for (const b of order)
      if (fwd[1].get(b.id) + suffix.get(b.id) - weights.get(b.id)[1] === total[1]) crit.add(b.id);
  }

  // --- 3. HTML emission ------------------------------------------------------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pos = b => { const [s, e] = extent.get(b.id); return `grid-column:${b.col + 1};grid-row:${s}/${e + 1}`; };
  const cls = b =>
    ["block", b.type === "input" && "in", b.type === "wait" && "wait", b.type === "final" && "final",
     b.type === "milestone" && "milestone", crit.has(b.id) && "crit"]
      .filter(Boolean).join(" ");

  const blockHtml = b => {
    if (b.type === "input")
      return `<div class="${cls(b)}" style="${pos(b)}">${b.items
        .map(i => `<div class="item"><b>${esc(i.qty)}</b> ${esc(i.label)}</div>`).join("")}</div>`;
    if (b.type === "milestone") {       // zero-duration checkpoint: slim accent bar
      const cons = (b.constraints || []).map(esc).join("<br>");
      return `<div class="${cls(b)}" style="${pos(b)}"><h3>⚑ ${esc(b.title)}</h3>${cons ? `<p>${cons}</p>` : ""}</div>`;
    }
    return `<div class="${cls(b)}" style="${pos(b)}">
      <h3>${esc(b.title)}</h3><span class="dur">${esc(b.duration)}</span>
      <p>${(b.constraints || []).map(esc).join("<br>")}</p>
    </div>`;
  };

  const tableRows = spec.blocks
    .filter(b => b.type !== "input")
    .map(b =>
      `<tr><td><b>${esc(b.title)}</b></td><td>${esc((b.covers || []).join(", ") || "—")}</td>` +
      `<td>${esc(b.duration || "—")}</td><td>${esc((b.constraints || []).join("; "))}</td></tr>`)
    .join("\n");

  let meta = String(spec.meta == null ? "" : spec.meta);
  if (meta.includes("{total}")) {
    if (!anyHours) throw new Error(`meta uses {total} but no block declares hours`);
    const t = total[0] === total[1] ? `${total[0]} h` : `${total[0]}–${total[1]} h`;
    meta = meta.split("{total}").join(t);
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.title)}</title>
<style>
  :root{--ink:#1a1a1a;--line:#8a8a8a;--input:#f2efe4;--action:#fff;--final:#e4efd9;--accent:#b45309;--bg:#fafafa}
  *{box-sizing:border-box}
  body{margin:0;padding:24px;background:var(--bg);color:var(--ink);font-family:"Helvetica Neue",Arial,sans-serif}
  h1{font-size:26px;margin:0 0 4px}
  .meta{font-size:13px;color:#444;margin:0 0 16px}
  .flow{display:grid;grid-template-rows:repeat(${maxRow},52px);grid-auto-columns:1fr;gap:6px}
  .block{border:1.5px solid var(--line);background:var(--action);padding:8px 10px;font-size:12.5px;line-height:1.35;overflow:hidden}
  .block h3{margin:0 0 2px;font-size:14px}
  .block .dur{display:inline-block;font-weight:700;font-size:12px;background:#f5f5f5;border:1px solid #ddd;border-radius:3px;padding:0 5px;margin-bottom:3px}
  .block p{margin:0}
  .in{background:var(--input);display:flex;flex-direction:column;justify-content:space-around;gap:2px}
  .in .item{font-size:12px}
  .in .item b{font-size:12px}
  .wait{border-style:dashed}
  .crit{border-width:2.5px;border-color:#333}
  .milestone{border-color:var(--accent);color:var(--accent);text-align:center}
  .final{background:var(--final);border-color:#7ba05b}
  table{border-collapse:collapse;font-size:12.5px;margin-top:20px;width:100%}
  th,td{border:1px solid #ccc;padding:4px 8px;text-align:left}
  th{background:#eee}
</style>
</head>
<body>
<h1>${esc(spec.title)}</h1>
<p class="meta">${esc(meta)}</p>
<div class="flow">
${[...spec.blocks].sort((a, b) => a.col - b.col || extent.get(a.id)[0] - extent.get(b.id)[0]).map(blockHtml).join("\n")}
</div>
<table>
<tr><th>Task</th><th>Depends on</th><th>Duration</th><th>Constraints</th></tr>
${tableRows}
</table>
</body>
</html>
`;

  return { html, extent, crit, total, maxRow };
}

module.exports = { render };

// --- CLI -------------------------------------------------------------------
if (require.main === module) {
  const spec = JSON.parse(fs.readFileSync(process.argv[2] || "flow.json", "utf8"));
  const { html, maxRow } = render(spec);
  if (process.argv[3]) fs.writeFileSync(process.argv[3], html);
  else process.stdout.write(html);
  console.error(`OK: ${spec.blocks.length} blocks, ${maxRow} rows — diagram written.`);
}

#!/usr/bin/env node
// project-flow-diagram renderer — the single source of truth pipeline.
// A flow spec declares blocks and their dependencies (covers); this script
// derives every block's row extent from those dependencies, validates the
// left-to-right rules, and emits a self-contained HTML diagram plus an
// accessible table. Spans are never hand-computed.
// Usage: node render.js [spec.json] > diagram.html
"use strict";
const fs = require("fs");

const MIN_ROWS = { task: 2, wait: 2, final: 2 }; // legibility floor per block
const READING_NOTE =
  "Reads left to right: each block depends on and engulfs the results of everything to its left.";

const spec = JSON.parse(fs.readFileSync(process.argv[2] || "flow.json", "utf8"));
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
  for (const id of b.covers || []) {
    const dep = byId.get(id);
    if (!dep) throw new Error(`${b.id}: covers unknown block "${id}"`);
    if (dep.col >= b.col) throw new Error(`${b.id}: covers "${id}" which is not strictly to its left`);
  }
  let start, end;
  if (b.rows) {                       // explicit split of a parent band
    [start, end] = b.rows;
  } else if (b.covers && b.covers.length) { // dependency extent = union hull
    const spans = b.covers.map(id => extent.get(id));
    start = Math.min(...spans.map(s => s[0]));
    end = Math.max(start + (MIN_ROWS[b.type] || 2) - 1, ...spans.map(s => s[1]));
  } else {                            // fresh branch: stack on next free rows
    start = cursor.get(b.col) || 1;
    const size = b.type === "input" ? b.items.length : (MIN_ROWS[b.type] || 2);
    end = start + size - 1;
  }
  claim(b, start, end);
}

const maxRow = Math.max(...[...extent.values()].map(e => e[1]));

// --- 2. HTML emission ------------------------------------------------------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pos = b => { const [s, e] = extent.get(b.id); return `grid-column:${b.col + 1};grid-row:${s}/${e + 1}`; };
const cls = b =>
  ["block", b.type === "input" && "in", b.type === "wait" && "wait", b.type === "final" && "final", b.critical && "crit"]
    .filter(Boolean).join(" ");

const blockHtml = b => {
  if (b.type === "input")
    return `<div class="${cls(b)}" style="${pos(b)}">${b.items
      .map(i => `<div class="item"><b>${esc(i.qty)}</b> ${esc(i.label)}</div>`).join("")}</div>`;
  return `<div class="${cls(b)}" style="${pos(b)}">
      <h3>${esc(b.title)}</h3><span class="dur">${esc(b.duration)}</span>
      <p>${(b.constraints || []).map(esc).join("<br>")}</p>
    </div>`;
};

const tableRows = spec.blocks
  .filter(b => b.type !== "input")
  .map(b =>
    `<tr><td><b>${esc(b.title)}</b></td><td>${esc((b.covers || []).join(", ") || "—")}</td>` +
    `<td>${esc(b.duration)}</td><td>${esc((b.constraints || []).join("; "))}</td></tr>`)
  .join("\n");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.title)}</title>
<style>
  :root{--ink:#1a1a1a;--line:#8a8a8a;--input:#f2efe4;--action:#fff;--final:#e4efd9;--bg:#fafafa}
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
  .final{background:var(--final);border-color:#7ba05b}
  table{border-collapse:collapse;font-size:12.5px;margin-top:20px;width:100%}
  th,td{border:1px solid #ccc;padding:4px 8px;text-align:left}
  th{background:#eee}
</style>
</head>
<body>
<h1>${esc(spec.title)}</h1>
<p class="meta">${esc(spec.meta)} · ${READING_NOTE}</p>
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

fs.writeFileSync(process.argv[3] || "/dev/stdout", html);
console.error(`OK: ${spec.blocks.length} blocks, ${maxRow} rows — diagram written.`);

# Plan — Honor the skill contract: language, critical path, milestones, tests

All facts below were re-verified against the current code (render.js, flow.json, SKILL.md, README.md, package.json, bin.js, example.html — full reads, plus a byte-identical regeneration of `example.html` confirming it is in sync today).

## Contract (plain language)

**Problem.** Four contract violations between the item, SKILL.md and the code:
1. `READING_NOTE` (render.js:12–13) is hardcoded English, concatenated unescaped into the header meta line (render.js:110) — every French project rendered by the pipeline gets an English sentence in its header. SKILL.md §2 already says the note belongs to the meta line.
2. The critical path and header total are hand-asserted: 8 hand-set `"critical": true` flags in flow.json and a hand-written total in `flow.json:3`. No code anywhere computes a path or a total (grep "hours": zero matches; SKILL.md:32 and README:12 are unimplemented prose).
3. No `milestone` type exists: the type system is closed (`MIN_ROWS` render.js:11, `cls` render.js:59–61, `blockHtml` render.js:63–70); the skill spec calls for tasks *and* milestones ("Tâches & jalons", zero-duration checkpoints).
4. No tests, no regeneration guard: no test file, no `scripts` section in package.json; `example.html` is a committed artifact that can silently drift.

Two one-liners: default output goes to `"/dev/stdout"` (render.js:122, breaks Windows); the vestigial `|| 0` in the sort comparator **does not exist** in the current code (grep `\|\| 0`: zero matches; render.js:33 and render.js:112 are clean) — nothing to drop, to be noted in the change report, not changed.

**Contract.** After the change:
- `node render.js flow.json` emits a header whose every word comes from the spec (`spec.meta`) plus one **derived** total value; the literal `READING_NOTE` string no longer exists in render.js.
- The renderer computes the critical path (longest chain through the `covers` DAG, weights from a new optional numeric `hours: [min, max]` field, waits included, inputs excluded as they carry no duration) and derives both the `.crit` marking and the header total. The `critical` field is gone from the spec, the renderer and the worked example.
- `type: "milestone"` is accepted: validated exactly like other blocks (strictly-left covers, same-column overlap), legibility floor of 1 row, rendered as a slim accent-colored bar, `"—"` as duration in the accessible table. The worked example gains one realistic milestone ("Paint inspected — colour validated") after `paint`, before the wallpaper/skirting split.
- `npm test` exists and passes: it asserts the worked example's spans, the derived crit set and total, that bad specs throw (unknown cover, non-left cover, same-column overlap), and that the committed `example.html` is byte-identical to what the renderer produces from `flow.json` (fails on any diff).
- Default output writes to `process.stdout` (cross-platform), not `"/dev/stdout"`.

**Protected behavior.**
- CLI contract unchanged: `node render.js [spec.json] [output]`; success note stays on stderr; deterministic byte-identical output for a given spec (stable sort untouched).
- Row-assignment rules unchanged for existing types: covers hull, explicit `rows`, stacking, all three validations and their `${id}:`-prefixed error messages.
- Existing example geometry: `grid-template-rows:repeat(8,52px)` stays (the milestone covers `paint`'s extent [1,8], so `maxRow` is still 8); wallpaper/skirting explicit rows [1,5]/[6,8] unchanged; `.crit` visual (2.5px border) still marks the critical path, now derived.
- SKILL.md §3 "Default output language: French" is strengthened, not weakened: the renderer must contain no hardcoded user-visible language.
- Packaging: `files` in package.json and `bin.js` deploy list stay as-is (test.js intentionally not shipped).

**Non-goals.**
- No CI, no test framework dependency (plain `node test.js` with `assert`; engines stay `node >= 14`).
- No French worked example (repo stays English throughout; rendered output language remains spec-driven).
- No calendar-day conversion of the derived total (hours only), no new CSS design system beyond one accent variable for milestones.
- No reworking of the item's absent `|| 0` (fact-checked: not present).
- No changes to bin.js, package.json `files`, or the skill's frontmatter beyond mentioning milestones.

**Proof.**
- Fail-before (verified today): `node render.js flow.json | grep "Reads left to right"` matches (English note hardcoded); `grep '"critical"' flow.json` → 8 matches, `grep hours flow.json` → 0; `type: "milestone"` rejected (falls into generic branch); `npm test` → "Missing script: test"; `node -e 'require("./render.js")'` executes the whole pipeline (argv-driven side effects).
- Pass-after: `npm test` green; regenerated `example.html` shows a header meta built from spec.meta with the derived total ("93–97 h"), no hardcoded note, 12 blocks (11 + milestone), 9 `.crit` blocks (8 previous + milestone, `admin`/`materials`/`skirting` unmarked — matching the current hand flags), a `.milestone` block at column 8, `repeat(8,52px)` unchanged.
- Repo checks: `grep READING_NOTE render.js` → 0; `grep critical render.js flow.json` → 0; `grep '/dev/stdout' render.js` → 0; `node render.js flow.json > /tmp/out.html && diff /tmp/out.html example.html` → empty.

## Design decisions (made explicit, not expandable)

- **How the derived total reaches the header without hardcoding English**: `spec.meta` carries a `{total}` placeholder; the renderer replaces it with the derived value (`"93–97 h"`, or `"48 h"` when min = max). Wording/units/language stay in the spec, the number stays computed — this is the direct implementation of "replace the hand-written total with the derived value" while honoring the French-default rule that item 1 exists to enforce. If `{total}` is present but no block declares `hours`, the renderer throws (loud failure, pipeline style). Specs without `{total}` render meta as-is.
- **Critical path semantics**: nodes = non-input blocks; edge weight = a block's `hours` (missing `hours` → 0, so milestones and unweighted blocks sit on chains for free); longest chain computed twice — once summing `hours[0]`, once `hours[1]` — giving the total range. Crit marking = all non-input blocks lying on a maximum-`hours[1]` chain (deterministic; ties mark every tied chain). On `flow.json` this reproduces exactly today's 8 hand flags plus the milestone.
- **Testability**: render.js gets a minimal, behavior-preserving restructure — the pipeline moves into an exported `render(spec)` (returning `{ html, extent, crit, total, maxRow }`), the CLI runs under `if (require.main === module)`. This is what makes "asserts the worked example's spans" and "bad specs throw" direct in-process assertions instead of brittle HTML-order parsing; CLI output stays byte-identical.
- **Milestone rendering**: no `duration`/`hours` in spec; `MIN_ROWS.milestone = 1`; CSS adds `--accent` (amber ~`#b45309`), a `.milestone` class (accent border/text, centered, slim content) ordered so `.crit.milestone` stays both visibly critical and visibly a milestone; the accessible table shows `"—"` for missing duration.

## Implementation steps

### 1. render.js — language fix + stdout default (items 1 & one-liner)
- Delete `READING_NOTE` (render.js:12–13).
- Header meta line becomes `esc(spec.meta with {total} substituted)` — nothing else appended (render.js:110).
- `fs.writeFileSync(process.argv[3] || "/dev/stdout", html)` → if `argv[3]` write file, else `process.stdout.write(html)`.

### 2. render.js — derived critical path and total (item 2)
- Read optional `hours: [min, max]` per block; validate numeric, min ≤ max (throw otherwise).
- After row assignment, compute (over non-input blocks, DAG = `covers` edges): `total = [longestByMin, longestByMax]`; `crit` = set of blocks on a max chain.
- `cls(b)` drops `b.critical`, gains `crit.has(b.id)` → `"crit"`.
- `{total}` substitution in meta: `"93–97 h"` / `"48 h"` when equal; throw if placeholder present but no `hours` anywhere.

### 3. render.js — milestone type (item 3)
- `MIN_ROWS = { task: 2, wait: 2, final: 2, milestone: 1 }`.
- `cls`: add `milestone` class; `blockHtml`: milestone branch — slim accent bar (`<h3>⚑ title</h3>` + optional constraints, no duration chip).
- `tableRows`: duration cell falls back to `"—"` when `b.duration` missing.
- CSS: add `--accent` and `.milestone` rules; keep `.crit` (now driven by the derived set).

### 4. render.js — export for tests (enabler for item 4)
- Wrap pipeline in `function render(spec)` returning `{ html, extent, crit, total, maxRow }`; `module.exports = { render }`; CLI block under `if (require.main === module)` with identical messages/behavior.

### 5. flow.json — spec updated (items 1–3)
- Remove all 8 `"critical": true`.
- Add `hours` to the 9 non-input, non-milestone blocks: approval [48,48], strip [3,4], skim [4,6], dry [24,24], sand [2,2], paint [6,6], wallpaper [5,6], skirting [2,2], acceptance [1,1].
- Insert milestone after `paint`: `{ "id": "inspection", "col": 7, "type": "milestone", "title": "Paint inspected — colour validated", "constraints": ["Raking light, colour match under daylight"], "covers": ["paint"] }`.
- Shift columns: `wallpaper` and `skirting` → col 8 (rows [1,5] / [6,8] unchanged), `acceptance` → col 9.
- Meta: `"Total: {total} from approval request — landlord lead + on-site work incl. drying · Budget: €1,500 · Read: left to right — each block depends on and engulfs the results of everything to its left."` (note moved in per SKILL.md §2, hand-written total replaced by the placeholder).

### 6. test.js + npm script (item 4)
Plain `assert` script, no framework:
- **Spans** (in-process `render(flow)`): materials [1,6], admin [7,8], approval [7,8], strip/skim/dry/sand/paint [1,8] each, inspection [1,8], wallpaper [1,5], skirting [6,8], acceptance [1,8]; `maxRow = 8`.
- **Derived values**: `crit` = {approval, strip, skim, dry, sand, paint, inspection, wallpaper, acceptance} (not materials/admin/skirting); `total = [93, 97]`; meta in `html` contains "Total: 93–97 h" and no hardcoded-note duplication.
- **Bad specs throw** (in-process try/catch, same `${id}:` messages): unknown cover; cover not strictly left (`dep.col >= b.col`, same-col and right-col cases); same-column explicit-rows overlap.
- **Milestone plumbing**: milestone html has classes `block milestone`, no duration chip; table row shows "—"; `{total}` placeholder with zero `hours` blocks throws.
- **Regeneration guard**: spawn `node render.js flow.json <tmp>` → bytes equal `example.html`; spawn `node render.js flow.json` (no output arg) → stdout bytes equal `example.html` (proves the stdout default).
- package.json: `"scripts": { "test": "node test.js" }`.

### 7. Regenerate example.html
`node render.js flow.json example.html` — header shows derived total + spec-carried note; 12 blocks; 9 crit; milestone bar at column 8; `repeat(8,52px)` unchanged.

### 8. Docs realigned
- **SKILL.md §2**: meta line = derived total + context/budget + the reading note, all carried by `spec.meta` (note no longer renderer-owned).
- **SKILL.md §3**: "The header total is computed, never asserted" becomes a true statement — wording aligned: declare `hours: [min, max]`, the renderer derives the critical path, the crit marking and the total (waits included).
- **SKILL.md §5**: type enum `input | task | wait | final | milestone`; field list: remove `critical`, add optional `hours: [min, max]` and the `{total}` placeholder; one sentence of milestone semantics (zero-duration checkpoint, floor 1 row, "—" in the table); frontmatter description gains "milestones".
- **README.md**: "computed from the critical path" bullet now names `hours`; flow.json field list drops `critical`, gains `hours`/milestone; add one line documenting `npm test` as the drift guard.

### 9. Note for the change report
The `|| 0` removal from the item is a no-op: verified absent from render.js:33 and render.js:112 (research + fresh grep). Nothing changed for it.

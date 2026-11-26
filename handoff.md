# Handoff — round 3: close the input-in-hull NaN regression

Worktree `20261126T194826-9bbe9413`, item "Honor the skill contract: language, critical path, milestones, tests". Round 2 (commit `f26a1b2`, see `round-2-fix.patch`) closed both audit findings: `hours` on an input now throws, `type` is validated once, both `|| 2` fallbacks are gone, `MIN_ROWS` is the single table of truth. This round's audit approved everything in that patch **except one regression it introduced**. Implement the single fix below, keep every guard green, commit, done. Do not reopen anything explained in the round-2 handoff (`handoff.md` as of commit `123d5b9`) or the memory notes — the round-1/2 judgment calls stand.

## The finding — the only thing to change

**`render.js`, section 1, hull branch: deleting `|| 2` without an input exemption turns an `input` that declares `covers` into silent NaN output.**

The new type check deliberately exempts inputs (`b.type !== "input" && !MIN_ROWS[b.type]`), and the **stack** branch compensates for `MIN_ROWS.input === undefined` with a ternary — but the **hull** branch does not:

```js
const size = b.type === "input" ? b.items.length : MIN_ROWS[b.type];    // stack: handled
end = Math.max(start + MIN_ROWS[b.type] - 1, ...spans.map(s => s[1]));  // hull: NaN for inputs
```

Verified repro against the committed `render.js` (and verified clean against `209c6ea:render.js`):

```js
render({ title: "T", meta: "m", blocks: [
  { id: "in",  col: 0, type: "input", items: [{ qty: "1", label: "x" }, { qty: "2", label: "y" }] },
  { id: "mid", col: 1, type: "task", title: "M", covers: ["in"] },
  { id: "in2", col: 2, type: "input", items: [{ qty: "3", label: "z" }], covers: ["mid"] },
]})
// today:    extent in2 = [1, NaN], maxRow = NaN, html has repeat(NaN,52px), no error
// pre-fix:  extent in2 = [1, 2],  maxRow = 2, no NaN
```

`NaN` poisons `maxRow`, so the whole grid gets `grid-template-rows:repeat(NaN,52px)` — silent corruption, the exact class round 2 was eliminating. No test covers it. The input exemption makes the path reachable by design: the type check explicitly treats inputs as legal blocks whose extent must be computed.

## The fix — hoist one floor, delete the inline ternary

The two branches already duplicate the "legibility floor" concept, with the input ternary in only one of them. Hoist a single floor right after the type check (which guarantees every non-input type is in `MIN_ROWS`):

```js
const floor = b.type === "input" ? b.items.length : MIN_ROWS[b.type];
// hull branch:  end = Math.max(start + floor - 1, ...spans.map(s => s[1]));
// stack branch: end = start + floor - 1;   // delete the inline ternary
```

This restores the pre-fix behavior for input-with-covers specs, removes the stack branch's duplicated ternary, and keeps both `|| 2` fallbacks gone. Net simplification, not just a patch.

Then in `test.js`, next to the round-2 `throws()` cases: one case for an input with covers asserting the extent is finite and the html contains no `"NaN"` (or equivalently `maxRow` is a number). One assertion is enough; do not grow a new test section.

## Guardrails (unchanged from round 2)

- Do not touch `flow.json` or `example.html`; do not decompose `render.js` further; do not touch the crit/total math, the row-overlap validation, or packaging (`test.js` stays out of `files` and bin.js's list).
- CLI stdout/stderr stay byte-identical; `npm test` must stay green, including both subprocess byte-identity guards.
- No new spec fields, no `spec.lang`, no `<html lang="en">` change — recorded follow-ups only.
- Docs: nothing needs to grow. If you insist on a clause, one at most; the behavior restored is the pre-round-2 behavior, not a new contract.

## Assumptions taken this round (recorded, reversible)

1. An `input` declaring `covers` is a legal spec shape (mid-flow procured resources), not a contract violation — so the fix restores rendering for it rather than throwing `inputs carry no covers`. If the user prefers the loud-error route, it is a localized change, but it would need a doc clause and is not what the old code did.
2. Hull floor for an input = `items.length` (mirroring the stack branch), not the old constant 2. The two differ only for degenerate single-row hulls; no shipped spec is affected.
3. The pre-existing unclean crash on an `input` without `items` (raw `TypeError`, no `${id}:` message) was judged out of scope: earlier rounds are settled and the audit was scoped to the round-2 patch.
4. `handoff.md` (this file) supersedes the round-2 version; the harness-committed `plan.md`/`research.md` stay as history.

## Acceptance

- `npm test` green end-to-end, new input-covers case included.
- The three-block repro above renders with a finite extent and no `"NaN"` anywhere in the html.
- Fresh render of `flow.json` still byte-identical to `example.html` (file and stdout), all acceptance greps still empty.

No sensitive information was handled; nothing to redact.

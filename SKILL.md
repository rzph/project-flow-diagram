---
name: project-flow-diagram
description: Turn any project plan (renovation, DIY, hardware prototyping, construction site) into a left-to-right visual flow diagram of tasks, dependencies and durations — mosaic-style: grouped inputs at the far left, each action block vertically engulfing everything to its left it depends on, highlighted delivery block at the right. Use whenever the user submits a project, a task list, or a planning request; deliver a diagram, not prose.
---

# project-flow-diagram

Turn a project plan into a **left-to-right flow diagram**: inputs grouped on the left, action blocks that vertically engulf their upstream, delivery highlighted on the right. Layout reference: a mosaic/treemap that reads strictly left to right — `{baseDir}/example.html` is the worked example. Reusable pipeline: `{baseDir}/render.js` + `{baseDir}/flow.json`.

Apply this skill as soon as the user submits a project, a task list, or a planning request.

## 1. Reading & dependency rules

- The diagram reads **strictly left to right**.
- **Upstream rule**: an action block (task, step, check) vertically engulfs **everything to its left it directly depends on** — initial inputs/materials, preparatory tasks, permits, already-assembled subassemblies. Visually, the block's height covers all the upstream rows it consumes.
- **Parallel branches**: independent tasks run on distinct row bands, side by side.
- **Convergence**: when a task requires several branches to complete, its block spans all of them.
- **Sequence**: tasks chained on the same band advance rightward.

## 2. Zone structure

- **Header**: bold project title, then one meta line — total duration **derived from the blocks** (critical path, waits included) or realization window, budget/context if relevant — and the explicit note: *"Reads left to right: each block depends on and engulfs the results of everything to its left."*
- **Inputs column (far left)**: resources, materials, equipment, information, initial conditions — quantity/spec on the left, label on the right (`1 roll · wallpaper`). Group inputs vertically by the first task that consumes them: that grouping *is* the dependency.
- **Progression columns**: each block carries, in order — a **bold action-verb title** (Strip, Skim coat, Pull cables, Dry, Assemble, Check level); a **visible duration** distinguishing active work from waits (drying, curing, supplier lead time); **1–3 short constraint lines** (specs, tools, acceptance criteria: `flatness < 3 mm / 2 m`, `kill power before starting`, `hygrometry < 65 %`).
- **Final column**: delivery / commissioning / final acceptance, pastel-tinted, with its acceptance criteria.

## 3. Modeling rigor

- **Honest dependencies**: never converge branches that are not real technical or logical prerequisites.
- **Work ≠ wait**: a blocking drying/curing/supplier wait gets its own visible block with its duration, plus what can run in parallel meanwhile.
- **Critical path**: mark it (heavier border); convergences must be instantly readable.
- **The header total is computed, never asserted** — sum the critical path from the blocks, waits included.
- **Concision**: short, field-actionable lines; no filler jargon. Metric units and explicit durations (hours, days, weeks) by default.
- **Default output language: French**, unless the user asks otherwise.

## 4. Output

1. **Default — render, don't hand-place**: declare the project as a flow spec (same JSON shape as `{baseDir}/flow.json`) and run `node render.js spec.json > diagram.html`. The renderer derives every span from the declared dependencies and fails loudly on rule violations.
2. **Raster image generation: only on explicit request**, and only if the tool reliably renders dense text. Otherwise HTML/SVG keeps text crisp and aligned.
3. Always include the accessible table (emitted automatically): task · depends on · duration · constraints.

## 5. Pipeline contract

Spec blocks declare: `id`, `col` (column index), `type` (`input` | `task` | `wait` | `final`), `title` (inputs use `items` instead: quantity left, label right), `duration`, `constraints` (1–3 lines), `critical`, and `covers[]` — the ids of blocks **strictly to the left** that the block depends on and engulfs. Optional `rows: [start, end]` splits a parent band when branches re-divide after a convergence.

The renderer: covers hull → row extent; uncovered blocks stack on fresh rows; validates same-column overlaps and left-to-right covers. `flow.json` + `example.html` (bedroom renovation) are the shipped worked example — build the user's spec in the same shape and render it.

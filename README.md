# project-flow-diagram

A skill for coding agents (Pi, Claude Code, …): turn any project plan — renovation, DIY, hardware prototyping, construction site — into a **left-to-right visual flow diagram** of tasks, dependencies and durations, in the mosaic style of a reference layout: grouped inputs at the far left, each action block vertically engulfing everything to its left it depends on, highlighted delivery block at the right.

## How it works

- **Reads strictly left to right**: every action block vertically engulfs everything to its left it directly depends on — the block's height *is* the dependency.
- **Inputs column**: quantity/spec on the left, label on the right, grouped by the first task that consumes them.
- **Progression blocks**: bold action verb, visible duration (active work vs. drying/curing/supplier waits shown explicitly), 1–3 short constraint lines.
- **Convergence**: a task needing several branches spans all of them; branches that aren't real prerequisites are never merged in.
- **Final block**: delivery / final acceptance, pastel-tinted, with acceptance criteria.
- The header's total duration is **computed from the critical path**, never asserted.

## Single source of truth

The diagram is **declared once and rendered** — spans are never hand-computed:

- [`flow.json`](./flow.json) — the project as data: blocks with `title`, `duration`, `constraints`, `critical`, and `covers[]` (the blocks to the left it depends on / engulfs).
- [`render.js`](./render.js) — derives each block's row extent from its `covers`, validates the left-to-right rules (overlaps, unknown or non-left dependencies → hard errors), and emits a self-contained HTML diagram plus an accessible table.
- [`example.html`](./example.html) — the rendered worked example (bedroom renovation).

```sh
node render.js flow.json example.html
```

## Install

### npm

```sh
npx project-flow-diagram            # → ~/.agents/skills/project-flow-diagram/
npx project-flow-diagram --claude   # → ~/.claude/skills/project-flow-diagram/
```

### Manually

```sh
git clone https://github.com/rzph/project-flow-diagram
mkdir -p ~/.agents/skills
cp -r project-flow-diagram ~/.agents/skills/
```

Restart the agent session, then submit a project or a task list — the skill answers with the diagram (French by default, metric units, explicit durations).

## License

MIT — see [LICENSE](./LICENSE).

# niu-ink

A small TypeScript + React library for handwriting with Apple Pencil on iPad, in the browser. It is used by two host apps:

- `xiaoniuniu89/ink-notes`: Dan's personal handwritten notes app.
- Niu Real Book (`xiaoniuniu89/gig-book`): later, as a tool for marking up charts.

## What this library is (and is not)

- **Is:** the pen canvas, the tools (pen, highlighter, eraser, colours, thickness, undo/redo), a plain JSON page format, and PNG export.
- **Is not:** storage, sync, accounts, network calls or AI. The host app does all of that through props and callbacks. If a task needs any of those, it belongs in the host app, not here.

## Input rules

- Only Apple Pencil draws (`pointerType === "pen"`). Fingers scroll and pinch-zoom and never draw, so a resting palm does nothing.
- A mouse draws on desktop, with simulated pressure, so Dan can test on his Mac.
- Strokes use `perfect-freehand` with real Pencil pressure on iPad.

## How we work

- Dan is the architect. He makes the decisions; Claude is the tech lead who plans, builds and reports back.
- Spikes (issues labelled `spike`) end with a short written finding in `docs/spikes/<issue-number>-<slug>.md` and one recommendation. Spikes don't merge feature code.
- Record each architecture decision in `docs/decisions.md` (date, decision, why). Questions only Dan can answer go on the issue with the label `needs-dan`. Pick a sensible default, build on it, and list it for him to confirm.
- Build in small slices. Stop after each issue and report in plain words: what was built, what was decided, what Dan needs to decide.
- `npm run typecheck` and `npm run lint` must pass. No tests unless Dan asks for them.
- Keep dependencies minimal: React (peer), `perfect-freehand`. Ask before adding anything else.
- Files are lowercase-kebab.
- Commit straight to `main` until Dan sets up a `develop` branch.

## Privacy

Personal project. Never put employer or work content, names or tooling in this repo.

# Decisions

| Date | Decision | Why |
|------|----------|-----|
| 2026-11-28 | The canvas is its own library, separate from ink-notes. | Dan wants to reuse it in Niu Real Book for chart markup. |
| 2026-11-28 | No storage, sync, network or AI in the library. | Keeps it reusable: each host app decides how pages are stored and shared. |
| 2026-11-28 | Pen-only drawing; fingers scroll and zoom. | Palm rejection on iPad without settings. |
| 2026-11-28 | Pencil input: Pointer Events; fingers keep native scroll and pinch (`touch-action: pan-x pan-y pinch-zoom`, never `manipulation`); a non-passive touch listener calls `preventDefault` only for stylus touches; coalesced events on, predicted events off. | Fingers must scroll natively. Stopping only stylus touches keeps Safari from scrolling the pen and works around Scribble dropping strokes. See `docs/spikes/1-pencil-input.md`. |
| 2026-11-28 | Rendering: SVG. A committed layer with memoised perfect-freehand paths and a separate live layer for the current stroke. PNG export draws the JSON to an offscreen canvas. Whole-stroke eraser by geometry on the JSON. | Sharp at any zoom with no extra work, highlighter multiply works over a chart, and it matches Niu Real Book. Switch the committed layer to a canvas if 2,000 strokes lag on the iPad. See `docs/spikes/2-rendering.md`. |
| 2026-11-28 | Target iPadOS 18.2 or later. Older versions still draw, just with fewer points per stroke. | Coalesced events arrived in Safari 18.2. Dan confirmed. |
| 2026-11-28 | v1 eraser removes whole strokes only. | Simple, and works on the JSON with any renderer. Partial erase can come later by splitting strokes. Dan confirmed. |
| 2026-11-28 | Spike #8 (ink over host content) runs after #7. | It may change #4 and #5, so it's better done once they exist. Dan confirmed. |
| 2026-11-28 | Build issues run as cloud Claude sessions: tag @claude on the issue, the workflow opens a PR, the tech lead reviews it and lands it on main as one commit. | Dan asked for cloud sessions. Review before main keeps "one commit per issue". |
| 2026-11-28 | Page format v1: page units (1 unit = 1 CSS px at zoom 1), default 1000 × 1414. Points are a flat `[x, y, pressure]` list, rounded to 0.1 and 0.01. **No timestamps.** 8-character random stroke ids. | Compact JSON. Nothing in v1 needs timing. It can come in v2 through `migratePage`. Default picked, for Dan to confirm. |
| 2026-11-28 | `InkCanvas` is a controlled component. The host updates `page` straight away in `onChange` and saves afterwards. | Simple and standard React. It avoids strokes flashing or getting lost while a save is in flight. |
| 2026-11-28 | With `readOnly`, the Pencil scrolls like a finger. | Nothing to draw, so no reason to block it. Default, for Dan to confirm. |
| 2026-11-28 | Tools: black, blue and red. Pen widths 2.5 and 5, highlighter widths 14 and 28. Highlighter is 40% see-through and multiplies under the ink. | A small, fixed set, as #6 asked. Values picked for Dan to tune. |
| 2026-11-28 | Picking a colour or thickness while the eraser is on switches back to the pen. One erase gesture is one undo step. History keeps 100 steps. | Least surprise. Defaults, for Dan to confirm. |
| 2026-11-28 | PNG export draws from the JSON (scale 2 by default) and lowers the scale to stay under iOS Safari's 16.7-megapixel canvas limit. | Works off screen, with no Safari SVG-to-canvas gotchas (spike 2). |

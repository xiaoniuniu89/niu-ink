# Decisions

| Date | Decision | Why |
|------|----------|-----|
| 2026-11-28 | The canvas is its own library, separate from ink-notes. | Dan wants to reuse it in Niu Real Book for chart markup. |
| 2026-11-28 | No storage, sync, network or AI in the library. | Keeps it reusable: each host app decides how pages are stored and shared. |
| 2026-11-28 | Pen-only drawing; fingers scroll and zoom. | Palm rejection on iPad without settings. |
| 2026-11-28 | Pencil input: Pointer Events; fingers keep native scroll and pinch (`touch-action: pan-x pan-y pinch-zoom`, never `manipulation`); a non-passive touch listener calls `preventDefault` only for stylus touches; coalesced events on, predicted events off. | Fingers must scroll natively. Stopping only stylus touches keeps Safari from scrolling the pen and works around Scribble dropping strokes. See `docs/spikes/1-pencil-input.md`. |
| 2026-11-28 | Rendering: SVG. A committed layer with memoised perfect-freehand paths and a separate live layer for the current stroke. PNG export draws the JSON to an offscreen canvas. Whole-stroke eraser by geometry on the JSON. | Sharp at any zoom with no extra work, highlighter multiply works over a chart, and it matches Niu Real Book. Switch the committed layer to a canvas if 2,000 strokes lag on the iPad. See `docs/spikes/2-rendering.md`. |

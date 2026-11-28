# Spike 2: Canvas 2D or SVG for rendering strokes

Issue #2. Date: 2026-11-28. No feature code.

Tags: **[verified]** a source we read says it. **[inferred]** our reasoning from sources. **[unverified]** no source found; on Dan's test list.

## Trade-offs

| | Canvas 2D | SVG |
|---|---|---|
| ~2,000 strokes | Cost stays flat, but needs layers and caching | One DOM node per stroke. Needs a separate live layer and memoising |
| Pinch-zoom | Blurry until redrawn bigger, and limited by iOS canvas memory | Stays sharp (vector) |
| PNG export | Native `toBlob` | Same: draw the JSON to an offscreen canvas |
| Ink over a PDF or photo | Works. Highlighter multiply needs its own canvas | Works. `mix-blend-mode: multiply` |
| Eraser | Geometry on the stroke points | Same |

### Many strokes
- Benchmarks show SVG cost growing with the number of nodes while canvas stays near flat. [verified] [Smus](https://smus.com/canvas-vs-svg-performance/), [ApexCharts](https://apexcharts.com/blog/javascript-chart-library-benchmark/). They are old or about charts, and none was run on an iPad.
- tldraw draws each freehand shape as SVG in the DOM and says it stays smooth "even with thousands of shapes". It culls off-screen shapes, and its default limit is 4,000 shapes per page. [verified] [tldraw performance](https://tldraw.dev/sdk-features/performance), [DrawShapeUtil](https://github.com/tldraw/tldraw/blob/main/packages/tldraw/src/lib/shapes/draw/DrawShapeUtil.tsx)
- Canva split long perfect-freehand strokes into segments, because recomputing the whole stroke on every point was slow on mobile. [verified] [Canva engineering](https://www.canva.dev/blog/engineering/behind-the-draw/)
- Excalidraw uses canvas, caches each element as a bitmap, and regenerates the bitmap when zoom changes. [verified] [renderElement.ts](https://github.com/excalidraw/excalidraw/blob/master/packages/element/src/renderElement.ts)
- How 2,000 SVG paths feel in WebKit on an iPad: [unverified]. This is Dan's first test.

### Pinch-zoom
- SVG redraws as vectors at any zoom. [inferred]
- A canvas must be redrawn at devicePixelRatio × pinch scale (`visualViewport.scale`) to stay sharp. [verified] [MDN](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport/scale)
- iOS limited one canvas to 4096×4096 until WebKit raised it to 8192×8192 in March 2024. [verified] [WebKit bug 271002](https://bugs.webkit.org/show_bug.cgi?id=271002)
- Total canvas memory is capped at roughly 224–384 MB, depending on the iOS version. [verified] [PQINA](https://pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/), [Apple forums](https://developer.apple.com/forums/thread/112218)
- A full iPad page at 3× zoom would be about 50 megapixels (about 200 MB), so a canvas would have to redraw only the visible area. [inferred]

### PNG export
- Drawing an SVG into a canvas has a history of Safari bugs: tainted canvases and `foreignObject`. [verified] [WebKit 108755](https://bugs.webkit.org/show_bug.cgi?id=108755), [WebKit 180301](https://bugs.webkit.org/show_bug.cgi?id=180301)
- We avoid them. The strokes are JSON, so export fills `Path2D`s on an offscreen canvas and calls `toBlob`, whichever renderer is on screen. [verified that perfect-freehand output works as a `Path2D`: [README](https://github.com/steveruizok/perfect-freehand). Inferred that this makes export renderer-neutral.]

### Ink over other content
- CSS `mix-blend-mode` blends with whatever sits behind it, such as the PDF page. [verified] [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/mix-blend-mode)
- Canvas `globalCompositeOperation` only blends inside its own bitmap. [verified] [MDN](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation)
- Both renderers can use `pointer-events: none` when not drawing. Niu Real Book already does this.

### Eraser
- Whole-stroke erase checks the distance from the eraser to the stroke points. This doesn't depend on the renderer, and Niu Real Book does it today.
- A future partial erase would split strokes in the JSON, so it doesn't change the answer. Canvas `destination-out` erase would make pixels the source of truth, which breaks the page format. [inferred]

## What Niu Real Book does
- **InkLayer** (chart markup, commit 42d6893): SVG, one `<path>` per stroke in page fractions. The highlighter uses `opacity: 0.4; mix-blend-mode: multiply`. React re-renders every path on every pen move, and there's no perfect-freehand.
- **PenPad** (small staff pad): Canvas 2D, redrawing everything on every move.
- Neither records why it chose its renderer. Neither has been checked on a real iPad.

## For Dan to test on the iPad
1. A demo page with 2,000 generated strokes: does writing still feel smooth? Do scrolling and pinching stay smooth?
2. Is ink sharp during a pinch and after it?
3. Does the highlighter look right (multiply) over a PDF page and over a photo? This one is for Niu Real Book later.

## Recommendation

**SVG.** It stays sharp under pinch-zoom with no extra work, the highlighter multiplies over a chart, and it matches Niu Real Book.

- **Committed layer:** one SVG the size of the page, with a `viewBox` in page units, so resize and zoom need no pixel-ratio code.
  - Each stroke is a filled perfect-freehand outline.
  - Compute each stroke's path once and memoise it, so writing never touches the other 2,000 paths.
  - Highlighters go in a group under the pen strokes.
- **Live layer:** a second SVG on top holding only the stroke being drawn. It is updated through a ref once per animation frame, not through React state. On pen-up the stroke joins the page JSON and the committed layer.
- **Export:** draw the JSON as `Path2D`s on an offscreen canvas at any scale, then `toBlob`.
- **Eraser:** geometric, on the JSON.
- Keep "stroke → path" separate from the renderer, so the committed layer can switch to a canvas without touching anything else.

**Revisit if** test 1 lags on a dense page. Then the committed layer becomes a canvas bitmap redrawn when strokes change and when a zoom settles, Excalidraw-style, and the live SVG stays.

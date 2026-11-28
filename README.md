# niu-ink

Handwriting with Apple Pencil in the browser, as a small React library. Pen-only drawing (palm and fingers ignored), pen, highlighter and eraser, undo and redo, a plain JSON page format, and PNG export.

No storage, sync or AI inside: the host app handles those.

Used by [ink-notes](https://github.com/xiaoniuniu89/ink-notes), and later by Niu Real Book for chart markup.

Status: not built yet. See the issues for the plan, and `docs/decisions.md` for decisions.

## Install

```sh
npm install github:xiaoniuniu89/niu-ink
```

The package builds itself on install (`prepare`), so `dist/` isn't committed. React 18 or later is a peer dependency.

## Run the demo on the iPad

```sh
npm install
npm run demo
```

Open the `Network` address it prints (for example `http://192.168.1.20:5173/`) in Safari on the iPad. The iPad must be on the same Wi-Fi as the computer.

## Usage

```tsx
import { InkCanvas, createPage } from "niu-ink";

function Notes() {
  const [page, setPage] = useState(() => createPage());
  return <InkCanvas page={page} onChange={setPage} />;
}
```

`onChange` is called once per finished stroke with a new page (the input is never mutated). Treat `page` like a controlled input: have `onChange` update `page` straight away (e.g. `setPage`) and save afterwards. If the page isn't passed back, strokes are lost. `readOnly` turns drawing off; fingers still scroll. Only the Pencil (and a mouse on desktop) draws. Don't set `touch-action` on wrappers around the canvas: it would stop finger scrolling and pinch-zoom.

## Tools and undo

`InkCanvas` takes a `tool` prop (default: thin black pen): `{ type: "pen" | "highlighter", color, width }` or `{ type: "eraser" }`. `COLORS` (black, blue, red) and `WIDTHS` (thin and thick, per tool) hold the presets. The highlighter is see-through and drawn under the pen strokes. The eraser removes whole strokes; one drag is one `onChange`.

`useInkHistory` keeps undo and redo (up to 100 steps). `<InkToolbar>` is an optional toolbar; use your own instead if you like.

```tsx
const { page, onChange, undo, redo, canUndo, canRedo } = useInkHistory(createPage());
const [tool, setTool] = useState<InkTool>(DEFAULT_TOOL);

<InkToolbar tool={tool} onToolChange={setTool} onUndo={undo} onRedo={redo} canUndo={canUndo} canRedo={canRedo} />
<InkCanvas page={page} onChange={onChange} tool={tool} />
```

`reset(page)` replaces the page and clears the history (e.g. when loading another page). With your own state, use the plain `pushHistory`, `undoHistory`, `redoHistory` and `resetHistory` functions. Keyboard shortcuts are up to the host.

## Page format

A page is plain JSON. Save it however you like and load it back with `migratePage`, which checks the shape and upgrades older versions.

```json
{
  "version": 1,
  "width": 1000,
  "height": 1414,
  "background": "plain",
  "strokes": [
    {
      "id": "k3j9x0qa",
      "tool": "pen",
      "color": "#1a1a1a",
      "width": 4,
      "points": [100.5, 200, 0.42, 101.2, 201.4, 0.55, 103, 204.8, 0.61]
    }
  ]
}
```

- `background` is `"plain"`, `"lined"` or `"grid"`. `tool` is `"pen"` or `"highlighter"`.
- `width` and `height` are page units (1 unit = 1 CSS px at zoom 1).
- `points` is flat: `x, y, pressure, x, y, pressure, ...`. Pressure is 0 to 1. `addPoint` rounds x/y to 1 decimal and pressure to 2.

## Export

```ts
import { exportPng } from "niu-ink";

const blob = await exportPng(page, { background: true, scale: 2 });
```

`exportPng` draws the page from its JSON, so the canvas doesn't need to be on screen. It returns a PNG `Blob`.

- `background` (default `true`): white fill plus the page's lined or grid lines. `false` gives a transparent PNG with no lines.
- `scale` (default `2`): pixels per page unit. If the result would reach 16,777,216 pixels (the iOS Safari limit), the scale is lowered to fit.

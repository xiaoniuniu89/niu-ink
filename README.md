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

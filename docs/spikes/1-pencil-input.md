# Spike 1: Apple Pencil input in iPad Safari

Issue #1. Date: 2026-11-28. No feature code.

Tags: **[verified]** a source we read says it. **[inferred]** our reasoning from sources. **[unverified]** no source found; on Dan's test list.

## Findings

### Pointer events
- iOS Safari has had Pointer Events with `pointerType`, `pressure`, `tiltX` and `tiltY` since Safari 13. [verified] [MDN compat data](https://github.com/mdn/browser-compat-data/blob/main/api/PointerEvent.json)
- `getCoalescedEvents()`, `getPredictedEvents()`, `altitudeAngle` and `azimuthAngle` arrived in Safari 18.2 (shipped on iPadOS 18.2). [verified] [WebKit: Safari 18.2](https://webkit.org/blog/16301/webkit-features-in-safari-18-2/), [caniuse](https://caniuse.com/mdn-api_pointerevent_getcoalescedevents)
- On iOS 18.2, coalesced events came without `pointerId` and `target`. Read only position, pressure and time from them. [verified] [Flutter engine commit](https://dart.googlesource.com/external/github.com/flutter/engine/+/23447c4674b0837ada66d29099147e05a695cec4). Whether later versions fixed this: [unverified]
- A mouse reports `pressure` 0.5 while a button is held, so mouse strokes need simulated pressure. [verified] [MDN](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/pressure)
- Developers report about 240 Hz from `pointermove` on iPadOS 17, and 120 Hz in Low Power Mode. These are forum reports, not Apple docs. [verified as reports] [Apple forums 689375](https://developer.apple.com/forums/thread/689375). Whether coalesced events give a steady 240 Hz: [unverified]
- iPadOS blocks finger touches while the Pencil is down, and the other way round, so a resting palm can't break a stroke. [verified as report] [Apple forums 773213](https://developer.apple.com/forums/thread/773213)

### Pen draws, fingers scroll and zoom
- When Safari starts its own pan or zoom, it fires `pointercancel` and stops sending events for that touch. [verified] [WebKit bug 193962](https://bugs.webkit.org/show_bug.cgi?id=193962). So with `touch-action: pan-*`, a Pencil drag can scroll the page and cut the stroke short. [inferred, and Niu Real Book's code says the same]
- `touch-action: none` stops fingers from scrolling too, so it's wrong for us. [verified] [MDN touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action)
- Don't use `manipulation`. iOS Safari fails to fire `pointercancel` with it but does fire it with the spelled-out `pan-x pan-y pinch-zoom`. The bug is open. [verified] [WebKit bug 240917](https://bugs.webkit.org/show_bug.cgi?id=240917)
- The effective `touch-action` is the overlap of the element's value and every ancestor's, so a host wrapper can switch scrolling off by accident. [verified] [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action)
- What works: a non-passive `touchstart`/`touchmove` listener that calls `preventDefault()` only when a touch has `touchType === "stylus"`. Fingers keep native scroll and zoom. [verified in prior art: Niu Real Book `PenPad.tsx`, `InkLayer.tsx`. `Touch.touchType` is in iOS Safari 10+: [MDN compat data](https://github.com/mdn/browser-compat-data/blob/main/api/Touch.json)]
- tldraw and Excalidraw instead call `preventDefault` on every touch and do their own zoom. [verified] [tldraw](https://github.com/tldraw/tldraw/blob/98c344ce90e47001c5a1752cdec681362fc88b54/packages/editor/src/lib/hooks/useCanvasEvents.ts), [Excalidraw PR 4705](https://github.com/excalidraw/excalidraw/pull/4705). We don't copy that, because fingers must scroll natively.
- iOS Safari still needs `-webkit-user-select`. Unprefixed `user-select` is listed only for desktop Safari. `-webkit-touch-callout: none` stops the long-press menu. [verified] [MDN compat data](https://github.com/mdn/browser-compat-data/blob/main/css/properties/user-select.json)
- An Excalidraw user reported the magnifier loupe appearing while writing. [verified as report] [Excalidraw 3502](https://github.com/excalidraw/excalidraw/issues/3502). Whether our CSS plus the stylus `preventDefault` stops it: [unverified]

### Scribble
- Scribble can swallow Pencil `pointerdown`s on areas that aren't text fields, so fast strokes and dots go missing. The fix is `preventDefault()` in a non-passive touch listener: the same listener as above. [verified] [Apple forums 662874](https://developer.apple.com/forums/thread/662874), [mikepk.com](https://mikepk.com/2020/10/iOS-safari-scribble-bug/), [Excalidraw PR 4705](https://github.com/excalidraw/excalidraw/pull/4705)
- WebKit closed the original bug in 2022, [verified] [WebKit 217430](https://bugs.webkit.org/show_bug.cgi?id=217430), but tldraw users still report dropped strokes and freezes with Scribble on. [verified] [tldraw 5813](https://github.com/tldraw/tldraw/issues/5813), [5950](https://github.com/tldraw/tldraw/issues/5950)
- A web page can't turn Scribble off. Only the user can, in Settings › Apple Pencil. [inferred]

### perfect-freehand
- Defaults: `size 8, thinning .5, smoothing .5, streamline .5, simulatePressure true`. For real pressure, pass `[x, y, pressure]` points with `simulatePressure: false`. [verified] [README](https://github.com/steveruizok/perfect-freehand)
- tldraw, by the same author, uses a pen preset of `thinning .62, streamline .62, smoothing .62, simulatePressure false` with a custom easing, a mouse preset with `simulatePressure true`, and `thinning 0` for the highlighter. [verified] [tldraw getPath.ts](https://github.com/tldraw/tldraw/blob/98c344ce90e47001c5a1752cdec681362fc88b54/packages/tldraw/src/lib/shapes/draw/getPath.ts)

## What Niu Real Book does
- **PenPad** (#111, staff for writing music): Canvas 2D at device pixel ratio. CSS `touch-action: pan-x pan-y` with no `pinch-zoom`, so pinch on the pad is probably blocked [inferred]. Has the stylus-only `preventDefault` listener, `setPointerCapture`, one pointer at a time and coalesced events. No perfect-freehand.
- **InkLayer** (#146 step 2, drawing on charts): SVG paths, the same stylus listener and coalesced events. A finger draws until a Pencil has been seen, and after that `touch-action: pan-x pan-y pinch-zoom`. It throws the stroke away on `pointercancel`. No pressure.
- Its `docs/NEXT.md` says neither has had a real check on an iPad with a Pencil yet, so this prior art is untested on the device.

## For Dan to test on the iPad (needs the demo from #3)
1. With Scribble on: do fast strokes, "i" dots and stroke starts all come through? Any freezes?
2. Do one-finger scroll and two-finger pinch work over the canvas, without double-tap zoom or the loupe?
3. Does a resting palm ever leave a mark?
4. Your iPadOS version. Coalesced events need 18.2 or later.

## Recommendation

**Pencil draws through Pointer Events. Fingers get native scroll and zoom. One stylus-only touch listener stops Safari from scrolling or Scribbling the Pencil.**

- **CSS on the drawing surface:** `touch-action: pan-x pan-y pinch-zoom` (spelled out, never `manipulation`), `-webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent`. The README tells hosts not to narrow `touch-action` on wrappers.
- **Touch listener:** native `touchstart` and `touchmove` with `{ passive: false }`. Call `preventDefault()` only when a touch in `changedTouches` or `touches` has `touchType === "stylus"`.
- **Pointer listeners** (`down`, `move`, `up`, `cancel`):
  - `pen` draws with real pressure (0.5 if it reads 0).
  - `mouse` with button 0 draws with simulated pressure.
  - `touch` is ignored: no `preventDefault`, no capture.
  - One active `pointerId` with `setPointerCapture`.
  - On `pointercancel`, keep the points so far.
- **Coalesced events:** use `getCoalescedEvents()` when present and not empty, otherwise the event itself. `getPredictedEvents()` stays off at first. If it's added later, it goes on the live preview only and is never stored.
- **Timing:** collect points on every event and render once per `requestAnimationFrame`. Store raw points as `[x, y, pressure, t]`.
- **perfect-freehand starting options** (`w` is the chosen thickness, for Dan to tune):
  - Pen: `{ size: w*1.2, thinning: 0.6, smoothing: 0.6, streamline: 0.5, simulatePressure: false, easing: t => t*0.65 + Math.sin(t*Math.PI/2)*0.35 }`
  - Mouse: `{ size: w, thinning: 0.5, smoothing: 0.6, streamline: 0.65, simulatePressure: true }`
  - Highlighter: `{ size: w, thinning: 0, simulatePressure: false }`
  - `last: false` while drawing, `true` on pen-up.
  - The pen streamline of 0.5 is our default for crisper handwriting, not a sourced value.

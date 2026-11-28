import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  DEFAULT_TOOL,
  InkCanvas,
  InkToolbar,
  createPage,
  createStroke,
  exportPng,
  useInkHistory,
  version,
} from "../src/index";
import type { Background, InkTool, Page, Stroke } from "../src/index";

function testStrokes(count: number, page: Page): Stroke[] {
  const out: Stroke[] = [];
  for (let n = 0; n < count; n++) {
    const s = createStroke("pen", "#1a1a1a", 3);
    const len = 20 + Math.floor(Math.random() * 41);
    const x0 = 40 + Math.random() * (page.width - 200);
    const y0 = 40 + Math.random() * (page.height - 80);
    const amp = 6 + Math.random() * 12;
    const freq = 0.3 + Math.random() * 0.4;
    for (let i = 0; i < len; i++) {
      s.points.push(
        Math.round((x0 + i * 3) * 10) / 10,
        Math.round((y0 + Math.sin(i * freq) * amp) * 10) / 10,
        Math.round((0.3 + 0.5 * Math.abs(Math.sin(i * 0.2))) * 100) / 100,
      );
    }
    out.push(s);
  }
  return out;
}


type Info = {
  type: string;
  pressure: number;
  tiltX: number;
  tiltY: number;
};

const boxStyle = {
  height: 260,
  border: "2px dashed #888",
  borderRadius: 8,
  touchAction: "pan-x pan-y pinch-zoom",
  WebkitUserSelect: "none",
  userSelect: "none",
  WebkitTouchCallout: "none",
  WebkitTapHighlightColor: "transparent",
  padding: 8,
} as const;

function App() {
  const { page, onChange: setPage, undo, redo, canUndo, canRedo } =
    useInkHistory(createPage());
  const [tool, setTool] = useState<InkTool>(DEFAULT_TOOL);
  const [readOnly, setReadOnly] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [coalesced, setCoalesced] = useState(0);
  const [cancelCount, setCancelCount] = useState(0);
  const hasCoalesced =
    typeof PointerEvent !== "undefined" &&
    "getCoalescedEvents" in PointerEvent.prototype;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    // Stop Safari scrolling/Scribbling the Pencil; fingers are left alone.
    const onTouch = (e: TouchEvent) => {
      const stylus = (list: TouchList) =>
        Array.from(list).some(
          (t) => (t as Touch & { touchType?: string }).touchType === "stylus",
        );
      if (stylus(e.changedTouches) || stylus(e.touches)) e.preventDefault();
    };
    el.addEventListener("touchstart", onTouch, { passive: false });
    el.addEventListener("touchmove", onTouch, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onTouch);
      el.removeEventListener("touchmove", onTouch);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);
  const [withBackground, setWithBackground] = useState(true);
  const downloadPng = async () => {
    const blob = await exportPng(page, { background: withBackground });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "page.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const onPointer = (e: React.PointerEvent) => {
    const native = e.nativeEvent;
    // Only pointermove updates the coalesced count, so it survives pointerup.
    if (e.type === "pointermove" && native.getCoalescedEvents) {
      setCoalesced(native.getCoalescedEvents().length);
    }
    setInfo({
      type: e.pointerType,
      pressure: e.pressure,
      tiltX: e.tiltX,
      tiltY: e.tiltY,
    });
  };

  const onPointerCancel = (e: React.PointerEvent) => {
    setCancelCount((n) => n + 1);
    onPointer(e);
  };

  return (
    <main>
      <h1>niu-ink demo</h1>
      <p>Version {version}. Pencil should not scroll; fingers should.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0" }}>
        <button onClick={() => setPage({ ...page, strokes: [] })}>Clear</button>
        {(["plain", "lined", "grid"] as Background[]).map((b) => (
          <button
            key={b}
            disabled={page.background === b}
            onClick={() => setPage({ ...page, background: b })}
          >
            {b}
          </button>
        ))}
        <button
          onClick={() =>
            setPage({
              ...page,
              strokes: [...page.strokes, ...testStrokes(2000, page)],
            })
          }
        >
          Add 2,000 test strokes
        </button>
        <label>
          <input
            type="checkbox"
            checked={readOnly}
            onChange={(e) => setReadOnly(e.target.checked)}
          />{" "}
          Read-only
        </label>
        <button onClick={downloadPng}>Download PNG</button>
        <label>
          <input
            type="checkbox"
            checked={withBackground}
            onChange={(e) => setWithBackground(e.target.checked)}
          />{" "}
          with background
        </label>
        <span>Strokes: {page.strokes.length}</span>
      </div>
      <div style={{ margin: "8px 0" }}>
        <InkToolbar
          tool={tool}
          onToolChange={setTool}
          onUndo={undo}
          onRedo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
        />
      </div>
      <InkCanvas
        page={page}
        tool={tool}
        onChange={setPage}
        readOnly={readOnly}
        style={{ border: "1px solid #ccc", background: "#fff", marginBottom: 16 }}
      />
      <div
        ref={boxRef}
        style={boxStyle}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerUp={onPointer}
        onPointerCancel={onPointerCancel}
      >
        <strong>Pointer test box</strong>
        <pre>
          {info
            ? `pointerType: ${info.type}
pressure: ${info.pressure.toFixed(3)}
tiltX: ${info.tiltX}  tiltY: ${info.tiltY}
coalesced events (last move): ${coalesced}`
            : "Touch or draw here."}
          {"\n"}pointercancel count: {cancelCount}
          {"\n"}getCoalescedEvents exists: {String(hasCoalesced)}
        </pre>
      </div>
      <pre>{navigator.userAgent}</pre>
      <div
        style={{
          height: 1600,
          marginTop: 16,
          background: "linear-gradient(#fff, #cde)",
        }}
      >
        Scroll space: swipe with a finger to test scrolling.
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);

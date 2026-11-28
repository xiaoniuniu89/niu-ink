import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { version } from "../src/index";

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

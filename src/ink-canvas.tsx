import { memo, useEffect, useMemo, useRef } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { outlineToSvgPath, strokeOutline } from "./freehand";
import { createStroke } from "./page";
import type { Background, Page, Stroke } from "./page";

/** The one place the fixed pen lives. #6 turns this into a prop. */
const PEN = { color: "#1a1a1a", width: 3 } as const;

const GRID_SPACING = 40;
const GRID_COLOR = "#d8d8d8";

export interface InkCanvasProps {
  page: Page;
  /**
   * Called once per finished stroke with a new Page. The input is never mutated.
   * Treat `page` like a controlled input: update it straight away (e.g. `setPage`),
   * then save afterwards. The canvas builds the next stroke on the page it last
   * emitted, but a host that doesn't pass the new page back will lose strokes.
   */
  onChange?: (page: Page) => void;
  /** No drawing. Fingers still scroll. */
  readOnly?: boolean;
  className?: string;
  style?: CSSProperties;
}

const surfaceStyle: CSSProperties = {
  position: "relative",
  width: "100%",
  touchAction: "pan-x pan-y pinch-zoom",
  WebkitUserSelect: "none",
  userSelect: "none",
  WebkitTouchCallout: "none",
  WebkitTapHighlightColor: "transparent",
};

const svgStyle: CSSProperties = {
  display: "block",
  width: "100%",
  height: "auto",
};
const liveSvgStyle: CSSProperties = {
  display: "block",
  position: "absolute",
  top: 0,
  left: 0,
  width: "100%",
  height: "100%",
  pointerEvents: "none",
};

// Path strings are computed once per committed Stroke object.
const pathCache = new WeakMap<Stroke, string>();

function committedPath(stroke: Stroke): string {
  let d = pathCache.get(stroke);
  if (d === undefined) {
    d = outlineToSvgPath(strokeOutline(stroke, true));
    pathCache.set(stroke, d);
  }
  return d;
}

const StrokePath = memo(function StrokePath({ stroke }: { stroke: Stroke }) {
  return <path d={committedPath(stroke)} fill={stroke.color} />;
});

const BackgroundLines = memo(function BackgroundLines({
  background,
  width,
  height,
}: {
  background: Background;
  width: number;
  height: number;
}) {
  if (background === "plain") return null;
  const lines: React.ReactElement[] = [];
  for (let y = GRID_SPACING; y < height; y += GRID_SPACING) {
    lines.push(<line key={`h${y}`} x1={0} y1={y} x2={width} y2={y} />);
  }
  if (background === "grid") {
    for (let x = GRID_SPACING; x < width; x += GRID_SPACING) {
      lines.push(<line key={`v${x}`} x1={x} y1={0} x2={x} y2={height} />);
    }
  }
  return (
    <g stroke={GRID_COLOR} strokeWidth={1}>
      {lines}
    </g>
  );
});

const hasStylus = (list: TouchList) =>
  Array.from(list).some(
    (t) => (t as Touch & { touchType?: string }).touchType === "stylus",
  );

export function InkCanvas({
  page,
  onChange,
  readOnly,
  className,
  style,
}: InkCanvasProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const livePathRef = useRef<SVGPathElement>(null);
  const pageRef = useRef(page);
  const onChangeRef = useRef(onChange);
  const activeRef = useRef<{ pointerId: number; stroke: Stroke } | null>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    pageRef.current = page;
    onChangeRef.current = onChange;
  });

  // Stop Safari scrolling or Scribbling the Pencil. Fingers are left alone.
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el || readOnly) return;
    const onTouch = (e: TouchEvent) => {
      if (hasStylus(e.changedTouches) || hasStylus(e.touches))
        e.preventDefault();
    };
    el.addEventListener("touchstart", onTouch, { passive: false });
    el.addEventListener("touchmove", onTouch, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onTouch);
      el.removeEventListener("touchmove", onTouch);
    };
  }, [readOnly]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const clearLive = () => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    livePathRef.current?.setAttribute("d", "");
  };

  // A pen going read-only mid-stroke drops the stroke.
  useEffect(() => {
    if (readOnly && activeRef.current) {
      activeRef.current = null;
      clearLive();
    }
  }, [readOnly]);

  const scheduleLive = () => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const active = activeRef.current;
      if (!active) return;
      livePathRef.current?.setAttribute(
        "d",
        outlineToSvgPath(strokeOutline(active.stroke, false)),
      );
    });
  };

  const addEventPoints = (e: ReactPointerEvent<HTMLDivElement>) => {
    const active = activeRef.current;
    if (!active) return;
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const native = e.nativeEvent;
    const coalesced = native.getCoalescedEvents?.() ?? [];
    const events: { clientX: number; clientY: number; pressure: number }[] =
      coalesced.length > 0 ? coalesced : [native];
    const mouse = e.pointerType === "mouse";
    const points = active.stroke.points;
    for (const p of events) {
      const pressure = mouse ? 0.5 : p.pressure || 0.5;
      const pt = new DOMPoint(p.clientX, p.clientY).matrixTransform(inv);
      points.push(
        Math.round(pt.x * 10) / 10,
        Math.round(pt.y * 10) / 10,
        Math.round(pressure * 100) / 100,
      );
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (readOnly || activeRef.current) return;
    if (e.pointerType === "touch") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture can fail if the pointer is already gone; drawing still works.
    }
    // The stroke's points array is mutated while drawing; it is private to this ref.
    activeRef.current = {
      pointerId: e.pointerId,
      stroke: createStroke("pen", PEN.color, PEN.width),
    };
    addEventPoints(e);
    scheduleLive();
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activeRef.current?.pointerId !== e.pointerId) return;
    addEventPoints(e);
    scheduleLive();
  };

  // Never add points on up/cancel: a pen reports pressure 0 on pointerup.
  const finish = (e: ReactPointerEvent<HTMLDivElement>) => {
    const active = activeRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    activeRef.current = null;
    clearLive();
    if (active.stroke.points.length < 3) return;
    const p = pageRef.current;
    const next = { ...p, strokes: [...p.strokes, active.stroke] };
    onChangeRef.current?.(next);
    // Keep a quick second stroke from building on a stale page.
    pageRef.current = next;
  };

  const { pen, highlighter } = useMemo(() => {
    const pen: Stroke[] = [];
    const highlighter: Stroke[] = [];
    for (const s of page.strokes)
      (s.tool === "highlighter" ? highlighter : pen).push(s);
    return { pen, highlighter };
  }, [page.strokes]);

  const viewBox = `0 0 ${page.width} ${page.height}`;

  return (
    <div
      ref={surfaceRef}
      className={className}
      style={{ ...surfaceStyle, ...style }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
    >
      <div style={{ position: "relative" }}>
        <svg ref={svgRef} viewBox={viewBox} style={svgStyle}>
          <BackgroundLines
            background={page.background}
            width={page.width}
            height={page.height}
          />
          <g opacity={0.4} style={{ mixBlendMode: "multiply" }}>
            {highlighter.map((s) => (
              <StrokePath key={s.id} stroke={s} />
            ))}
          </g>
          <g>
            {pen.map((s) => (
              <StrokePath key={s.id} stroke={s} />
            ))}
          </g>
        </svg>
        <svg viewBox={viewBox} style={liveSvgStyle}>
          <path ref={livePathRef} d="" fill={PEN.color} />
        </svg>
      </div>
    </div>
  );
}

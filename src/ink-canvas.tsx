import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { outlineToSvgPath, strokeOutline } from "./freehand";
import { createStroke } from "./page";
import type { Background, Page, Stroke } from "./page";
import { DEFAULT_TOOL } from "./tools";
import type { InkTool } from "./tools";

/** The eraser reaches this far (page units) plus half the stroke's width. */
const ERASER_RADIUS = 10;

const GRID_SPACING = 40;
const GRID_COLOR = "#d8d8d8";

export interface InkCanvasProps {
  page: Page;
  /**
   * Called once per finished stroke, or once per eraser gesture, with a new Page. The input is never mutated.
   * Treat `page` like a controlled input: update it straight away (e.g. `setPage`),
   * then save afterwards. The canvas builds the next stroke on the page it last
   * emitted, but a host that doesn't pass the new page back will lose strokes.
   */
  onChange?: (page: Page) => void;
  /** Current tool. Defaults to a thin black pen. */
  tool?: InkTool;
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

type Box = { minX: number; minY: number; maxX: number; maxY: number };
const boxCache = new WeakMap<Stroke, Box>();

function strokeBox(stroke: Stroke): Box {
  let b = boxCache.get(stroke);
  if (!b) {
    b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    const p = stroke.points;
    for (let i = 0; i + 2 < p.length; i += 3) {
      if (p[i] < b.minX) b.minX = p[i];
      if (p[i] > b.maxX) b.maxX = p[i];
      if (p[i + 1] < b.minY) b.minY = p[i + 1];
      if (p[i + 1] > b.maxY) b.maxY = p[i + 1];
    }
    boxCache.set(stroke, b);
  }
  return b;
}

function distPointSeg(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const cross = (ax: number, ay: number, bx: number, by: number) =>
  ax * by - ay * bx;

function segmentsCross(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  const d1 = cross(bx - ax, by - ay, cx - ax, cy - ay);
  const d2 = cross(bx - ax, by - ay, dx - ax, dy - ay);
  const d3 = cross(dx - cx, dy - cy, ax - cx, ay - cy);
  const d4 = cross(dx - cx, dy - cy, bx - cx, by - cy);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Distance between segments A-B and C-D (0 if they cross). */
function distSegSeg(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): number {
  if (segmentsCross(ax, ay, bx, by, cx, cy, dx, dy)) return 0;
  return Math.min(
    distPointSeg(ax, ay, cx, cy, dx, dy),
    distPointSeg(bx, by, cx, cy, dx, dy),
    distPointSeg(cx, cy, ax, ay, bx, by),
    distPointSeg(dx, dy, ax, ay, bx, by),
  );
}

/** Does the eraser segment A-B touch this stroke? Bounding box first, then segments. */
function eraserHits(
  stroke: Stroke,
  ax: number, ay: number, bx: number, by: number,
): boolean {
  const reach = ERASER_RADIUS + stroke.width / 2;
  const box = strokeBox(stroke);
  if (
    Math.max(ax, bx) < box.minX - reach ||
    Math.min(ax, bx) > box.maxX + reach ||
    Math.max(ay, by) < box.minY - reach ||
    Math.min(ay, by) > box.maxY + reach
  ) {
    return false;
  }
  const p = stroke.points;
  if (p.length < 3) return false;
  if (p.length === 3) return distPointSeg(p[0], p[1], ax, ay, bx, by) <= reach;
  for (let i = 0; i + 5 < p.length; i += 3) {
    if (distSegSeg(ax, ay, bx, by, p[i], p[i + 1], p[i + 3], p[i + 4]) <= reach)
      return true;
  }
  return false;
}

type Active =
  | { kind: "draw"; pointerId: number; stroke: Stroke }
  | {
      kind: "erase";
      pointerId: number;
      erased: Set<string>;
      last: { x: number; y: number } | null;
    };

const hasStylus = (list: TouchList) =>
  Array.from(list).some(
    (t) => (t as Touch & { touchType?: string }).touchType === "stylus",
  );

export function InkCanvas({
  page,
  onChange,
  tool = DEFAULT_TOOL,
  readOnly,
  className,
  style,
}: InkCanvasProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const livePathRef = useRef<SVGPathElement>(null);
  const pageRef = useRef(page);
  const onChangeRef = useRef(onChange);
  const activeRef = useRef<Active | null>(null);
  // Strokes the eraser has touched in the current drag; hidden until pointer up.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  // Style of the stroke being drawn, fixed at pointerdown so a mid-stroke tool change can't alter it.
  const [live, setLive] = useState<{ color: string; highlighter: boolean } | null>(null);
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
      setHidden((h) => (h.size ? new Set() : h));
      setLive(null);
    }
  }, [readOnly]);

  const scheduleLive = () => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const active = activeRef.current;
      if (active?.kind !== "draw") return;
      livePathRef.current?.setAttribute(
        "d",
        outlineToSvgPath(strokeOutline(active.stroke, false)),
      );
    });
  };

  const eventPoints = (e: ReactPointerEvent<HTMLDivElement>) => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return [];
    const inv = ctm.inverse();
    const native = e.nativeEvent;
    const coalesced = native.getCoalescedEvents?.() ?? [];
    const events: { clientX: number; clientY: number; pressure: number }[] =
      coalesced.length > 0 ? coalesced : [native];
    const mouse = e.pointerType === "mouse";
    return events.map((p) => {
      const pt = new DOMPoint(p.clientX, p.clientY).matrixTransform(inv);
      return {
        x: Math.round(pt.x * 10) / 10,
        y: Math.round(pt.y * 10) / 10,
        pressure: Math.round((mouse ? 0.5 : p.pressure || 0.5) * 100) / 100,
      };
    });
  };

  const addEventPoints = (e: ReactPointerEvent<HTMLDivElement>) => {
    const active = activeRef.current;
    if (!active) return;
    const pts = eventPoints(e);
    if (active.kind === "draw") {
      for (const p of pts) active.stroke.points.push(p.x, p.y, p.pressure);
      return;
    }
    let added = false;
    for (const p of pts) {
      const from = active.last ?? p;
      for (const s of pageRef.current.strokes) {
        if (active.erased.has(s.id)) continue;
        if (eraserHits(s, from.x, from.y, p.x, p.y)) {
          active.erased.add(s.id);
          added = true;
        }
      }
      active.last = { x: p.x, y: p.y };
    }
    if (added) setHidden(new Set(active.erased));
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
    if (tool.type === "eraser") {
      activeRef.current = {
        kind: "erase",
        pointerId: e.pointerId,
        erased: new Set(),
        last: null,
      };
      addEventPoints(e);
      return;
    }
    // The stroke's points array is mutated while drawing; it is private to this ref.
    activeRef.current = {
      kind: "draw",
      pointerId: e.pointerId,
      stroke: createStroke(tool.type, tool.color, tool.width),
    };
    setLive({ color: tool.color, highlighter: tool.type === "highlighter" });
    addEventPoints(e);
    scheduleLive();
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activeRef.current?.pointerId !== e.pointerId) return;
    addEventPoints(e);
    if (activeRef.current.kind === "draw") scheduleLive();
  };

  // Never add points on up/cancel: a pen reports pressure 0 on pointerup.
  const finish = (e: ReactPointerEvent<HTMLDivElement>) => {
    const active = activeRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    activeRef.current = null;
    clearLive();
    setLive(null);
    const p = pageRef.current;
    let next: Page;
    if (active.kind === "erase") {
      if (active.erased.size === 0) return;
      setHidden(new Set());
      next = { ...p, strokes: p.strokes.filter((s) => !active.erased.has(s.id)) };
    } else {
      if (active.stroke.points.length < 3) return;
      next = { ...p, strokes: [...p.strokes, active.stroke] };
    }
    onChangeRef.current?.(next);
    // Keep a quick second stroke from building on a stale page.
    pageRef.current = next;
  };

  const { pen, highlighter } = useMemo(() => {
    const pen: Stroke[] = [];
    const highlighter: Stroke[] = [];
    for (const s of page.strokes) {
      if (hidden.has(s.id)) continue;
      (s.tool === "highlighter" ? highlighter : pen).push(s);
    }
    return { pen, highlighter };
  }, [page.strokes, hidden]);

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
        <svg
          viewBox={viewBox}
          style={
            live?.highlighter
              ? { ...liveSvgStyle, opacity: 0.4, mixBlendMode: "multiply" }
              : liveSvgStyle
          }
        >
          <path ref={livePathRef} d="" fill={live?.color ?? "none"} />
        </svg>
      </div>
    </div>
  );
}

import { getStroke } from "perfect-freehand";
import type { StrokeOptions } from "perfect-freehand";
import type { Stroke } from "./page";

// Renderer-independent: turns a stroke into an outline polygon, then into an
// SVG path string. PNG export can feed the same string to `new Path2D(...)`.

const penEasing = (t: number) => t * 0.65 + Math.sin((t * Math.PI) / 2) * 0.35;

function optionsFor(stroke: Stroke, last: boolean): StrokeOptions {
  const w = stroke.width;
  if (stroke.tool === "highlighter") {
    return { size: w, thinning: 0, simulatePressure: false, last };
  }
  if (isMouseStroke(stroke.points)) {
    return {
      size: w,
      thinning: 0.5,
      smoothing: 0.6,
      streamline: 0.65,
      simulatePressure: true,
      last,
    };
  }
  return {
    size: w * 1.2,
    thinning: 0.6,
    smoothing: 0.6,
    streamline: 0.5,
    simulatePressure: false,
    easing: penEasing,
    last,
  };
}

/** Mouse strokes are stored with pressure exactly 0.5 on every point. */
function isMouseStroke(points: number[]): boolean {
  for (let i = 2; i < points.length; i += 3) {
    if (points[i] !== 0.5) return false;
  }
  return true;
}

/** Outline polygon for a stroke. `last` is false while drawing, true once committed. */
export function strokeOutline(stroke: Stroke, last: boolean): number[][] {
  const pts: number[][] = [];
  for (let i = 0; i + 2 < stroke.points.length; i += 3) {
    pts.push([stroke.points[i], stroke.points[i + 1], stroke.points[i + 2]]);
  }
  return getStroke(pts, optionsFor(stroke, last));
}

const average = (a: number, b: number) => (a + b) / 2;

/** Smooth closed SVG path through an outline (perfect-freehand's README recipe). */
export function outlineToSvgPath(points: number[][]): string {
  const len = points.length;
  if (len < 4) return "";
  let a = points[0];
  let b = points[1];
  const c = points[2];
  let result = `M${a[0].toFixed(2)},${a[1].toFixed(2)} Q${b[0].toFixed(2)},${b[1].toFixed(2)} ${average(b[0], c[0]).toFixed(2)},${average(b[1], c[1]).toFixed(2)} T`;
  for (let i = 2, max = len - 1; i < max; i++) {
    a = points[i];
    b = points[i + 1];
    result += `${average(a[0], b[0]).toFixed(2)},${average(a[1], b[1]).toFixed(2)} `;
  }
  return result + "Z";
}

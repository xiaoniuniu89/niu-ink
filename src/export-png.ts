import { outlineToSvgPath, strokeOutline } from "./freehand";
import type { Page, Stroke } from "./page";

export interface ExportPngOptions {
  /** White fill plus the page's lined/grid lines. false gives a transparent PNG with no lines. Default true. */
  background?: boolean;
  /** Pixels per page unit. Lowered if the canvas would pass the iOS Safari area limit. Default 2. */
  scale?: number;
}

// Keep in step with InkCanvas.
const GRID_SPACING = 40;
const GRID_COLOR = "#d8d8d8";
const HIGHLIGHTER_ALPHA = 0.4;

/** iOS Safari refuses canvases of 16,777,216 pixels or more. */
const MAX_PIXELS = 16_777_216;

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("exportPng: could not get a 2D canvas context.");
  return ctx;
}

function free(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function drawLines(ctx: CanvasRenderingContext2D, page: Page): void {
  if (page.background === "plain") return;
  ctx.strokeStyle = GRID_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = GRID_SPACING; y < page.height; y += GRID_SPACING) {
    ctx.moveTo(0, y);
    ctx.lineTo(page.width, y);
  }
  if (page.background === "grid") {
    for (let x = GRID_SPACING; x < page.width; x += GRID_SPACING) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, page.height);
    }
  }
  ctx.stroke();
}

function fillStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  const d = outlineToSvgPath(strokeOutline(stroke, true));
  if (!d) return;
  ctx.fillStyle = stroke.color;
  ctx.fill(new Path2D(d));
}

/**
 * Draws a page from its JSON to a PNG. Works without an InkCanvas on screen.
 * Rejects if the browser cannot produce a PNG.
 */
export async function exportPng(
  page: Page,
  options: ExportPngOptions = {},
): Promise<Blob> {
  const background = options.background ?? true;
  let scale = options.scale ?? 2;
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new Error("exportPng: scale must be a positive number.");
  }
  if (!(page.width > 0 && page.height > 0)) {
    throw new Error("exportPng: page width and height must be positive.");
  }

  // Lower the scale until the whole-pixel canvas fits under the area limit.
  const maxScale = Math.sqrt((MAX_PIXELS - 1) / (page.width * page.height));
  scale = Math.min(scale, maxScale);
  let width = Math.max(1, Math.floor(page.width * scale));
  let height = Math.max(1, Math.floor(page.height * scale));
  while (width * height >= MAX_PIXELS) {
    scale *= 0.999;
    width = Math.max(1, Math.floor(page.width * scale));
    height = Math.max(1, Math.floor(page.height * scale));
  }

  const canvas = makeCanvas(width, height);
  let layer: HTMLCanvasElement | null = null;
  try {
    const ctx = context(canvas);
    ctx.scale(width / page.width, height / page.height);

    if (background) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, page.width, page.height);
      drawLines(ctx, page);
    }

    // Highlighter strokes go on their own canvas, then multiply onto the page.
    const highlighter = page.strokes.filter((s) => s.tool === "highlighter");
    if (highlighter.length > 0) {
      layer = makeCanvas(width, height);
      const layerCtx = context(layer);
      layerCtx.scale(width / page.width, height / page.height);
      for (const stroke of highlighter) fillStroke(layerCtx, stroke);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = HIGHLIGHTER_ALPHA;
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(layer, 0, 0);
      ctx.restore();
    }

    for (const stroke of page.strokes) {
      if (stroke.tool !== "highlighter") fillStroke(ctx, stroke);
    }

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("exportPng: the browser could not create a PNG."));
      }, "image/png");
    });
  } finally {
    free(canvas);
    if (layer) free(layer);
  }
}

export const version = "0.0.0";

export { PAGE_VERSION, addPoint, createPage, createStroke, migratePage } from "./page";
export type { Background, Page, Stroke, Tool } from "./page";

export { InkCanvas } from "./ink-canvas";
export type { InkCanvasProps } from "./ink-canvas";

export { COLORS, DEFAULT_TOOL, WIDTHS } from "./tools";
export type { InkTool } from "./tools";

export { InkToolbar } from "./ink-toolbar";
export type { InkToolbarProps } from "./ink-toolbar";

export {
  MAX_HISTORY,
  createHistory,
  pushHistory,
  redoHistory,
  resetHistory,
  undoHistory,
  useInkHistory,
} from "./use-ink-history";
export type { InkHistory } from "./use-ink-history";

export { exportPng } from "./export-png";
export type { ExportPngOptions } from "./export-png";

export const version = "0.0.0";

export { PAGE_VERSION, addPoint, createPage, createStroke, migratePage } from "./page";
export type { Background, Page, Stroke, Tool } from "./page";

export { InkCanvas } from "./ink-canvas";
export type { InkCanvasProps } from "./ink-canvas";

export { exportPng } from "./export-png";
export type { ExportPngOptions } from "./export-png";

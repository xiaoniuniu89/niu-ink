export type InkTool =
  | { type: "pen" | "highlighter"; color: string; width: number }
  | { type: "eraser" };

export const COLORS = {
  black: "#1a1a1a",
  blue: "#1f5fd1",
  red: "#d12b2b",
} as const;

/** Base stroke widths in page units. */
export const WIDTHS = {
  pen: { thin: 2.5, thick: 5 },
  highlighter: { thin: 14, thick: 28 },
} as const;

export const DEFAULT_TOOL: InkTool = {
  type: "pen",
  color: COLORS.black,
  width: WIDTHS.pen.thin,
};

import type { CSSProperties } from "react";
import { COLORS, DEFAULT_TOOL, WIDTHS } from "./tools";
import type { InkTool } from "./tools";

export interface InkToolbarProps {
  tool: InkTool;
  onToolChange: (tool: InkTool) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const barStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 8,
};

const buttonStyle = (pressed: boolean): CSSProperties => ({
  minWidth: 44,
  minHeight: 44,
  padding: "0 12px",
  border: pressed ? "2px solid #222" : "1px solid #aaa",
  borderRadius: 8,
  background: pressed ? "#e4e4e4" : "#fff",
  color: "#222",
  font: "inherit",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  touchAction: "manipulation",
});

const COLOR_NAMES = ["black", "blue", "red"] as const;
const SIZES = ["thin", "thick"] as const;

export function InkToolbar({
  tool,
  onToolChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: InkToolbarProps) {
  const drawing = tool.type === "eraser" ? null : tool;
  const isThick = (t: NonNullable<typeof drawing>) =>
    t.width >= WIDTHS[t.type].thick;

  const switchTo = (type: "pen" | "highlighter") => {
    if (!drawing) {
      onToolChange(
        type === "pen"
          ? DEFAULT_TOOL
          : { type, color: COLORS.black, width: WIDTHS[type].thin },
      );
      return;
    }
    onToolChange({
      type,
      color: drawing.color,
      width: WIDTHS[type][isThick(drawing) ? "thick" : "thin"],
    });
  };

  // Colour and thickness always mean "the pen or highlighter"; from the eraser, the pen.
  const setColor = (color: string) => {
    onToolChange(
      drawing
        ? { ...drawing, color }
        : { type: "pen", color, width: WIDTHS.pen.thin },
    );
  };
  const setSize = (size: (typeof SIZES)[number]) => {
    onToolChange(
      drawing
        ? { ...drawing, width: WIDTHS[drawing.type][size] }
        : { type: "pen", color: COLORS.black, width: WIDTHS.pen[size] },
    );
  };

  return (
    <div role="toolbar" aria-label="Ink tools" style={barStyle}>
      <button
        type="button"
        aria-label="Pen"
        aria-pressed={tool.type === "pen"}
        style={buttonStyle(tool.type === "pen")}
        onClick={() => switchTo("pen")}
      >
        Pen
      </button>
      <button
        type="button"
        aria-label="Highlighter"
        aria-pressed={tool.type === "highlighter"}
        style={buttonStyle(tool.type === "highlighter")}
        onClick={() => switchTo("highlighter")}
      >
        Highlighter
      </button>
      <button
        type="button"
        aria-label="Eraser"
        aria-pressed={tool.type === "eraser"}
        style={buttonStyle(tool.type === "eraser")}
        onClick={() => onToolChange({ type: "eraser" })}
      >
        Eraser
      </button>
      {COLOR_NAMES.map((name) => {
        const pressed = drawing?.color === COLORS[name];
        return (
          <button
            key={name}
            type="button"
            aria-label={`Colour: ${name}`}
            aria-pressed={pressed}
            style={buttonStyle(pressed)}
            onClick={() => setColor(COLORS[name])}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="10" cy="10" r="9" fill={COLORS[name]} />
            </svg>
          </button>
        );
      })}
      {SIZES.map((size) => {
        const pressed = !!drawing && isThick(drawing) === (size === "thick");
        return (
          <button
            key={size}
            type="button"
            aria-label={`Thickness: ${size}`}
            aria-pressed={pressed}
            style={buttonStyle(pressed)}
            onClick={() => setSize(size)}
          >
            <svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true">
              <line
                x1="2"
                y1="10"
                x2="22"
                y2="10"
                stroke="#222"
                strokeWidth={size === "thin" ? 2 : 6}
                strokeLinecap="round"
              />
            </svg>
          </button>
        );
      })}
      <button
        type="button"
        aria-label="Undo"
        disabled={!canUndo}
        style={{ ...buttonStyle(false), opacity: canUndo ? 1 : 0.4 }}
        onClick={onUndo}
      >
        Undo
      </button>
      <button
        type="button"
        aria-label="Redo"
        disabled={!canRedo}
        style={{ ...buttonStyle(false), opacity: canRedo ? 1 : 0.4 }}
        onClick={onRedo}
      >
        Redo
      </button>
    </div>
  );
}

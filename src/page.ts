export type Background = "plain" | "lined" | "grid";
export type Tool = "pen" | "highlighter";

export interface Stroke {
  /** Short random id, unique within the page. */
  id: string;
  tool: Tool;
  /** CSS hex colour, e.g. "#1a1a1a". */
  color: string;
  /** Base width in page units. */
  width: number;
  /** Flat [x, y, pressure, x, y, pressure, ...]. x/y in page units, pressure 0..1. */
  points: number[];
}

export interface Page {
  version: 1;
  /** Page units (1 unit = 1 CSS px at zoom 1). */
  width: number;
  height: number;
  background: Background;
  /** In drawing order. */
  strokes: Stroke[];
}

export const PAGE_VERSION = 1;

const BACKGROUNDS: readonly string[] = ["plain", "lined", "grid"];
const TOOLS: readonly string[] = ["pen", "highlighter"];

export function createPage(
  options: Partial<Pick<Page, "width" | "height" | "background">> = {},
): Page {
  return {
    version: PAGE_VERSION,
    width: options.width ?? 1000,
    height: options.height ?? 1414,
    background: options.background ?? "plain",
    strokes: [],
  };
}

function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function createStroke(tool: Tool, color: string, width: number): Stroke {
  return { id: newId(), tool, color, width, points: [] };
}

export function addPoint(
  stroke: Stroke,
  x: number,
  y: number,
  pressure: number,
): Stroke {
  return {
    ...stroke,
    points: [
      ...stroke.points,
      Math.round(x * 10) / 10,
      Math.round(y * 10) / 10,
      Math.round(pressure * 100) / 100,
    ],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function checkStroke(value: unknown, index: number): void {
  const where = `strokes[${index}]`;
  if (!isRecord(value)) throw new Error(`Invalid page: ${where} is not an object.`);
  if (typeof value.id !== "string") throw new Error(`Invalid page: ${where}.id must be a string.`);
  if (typeof value.tool !== "string" || !TOOLS.includes(value.tool)) {
    throw new Error(`Invalid page: ${where}.tool must be "pen" or "highlighter".`);
  }
  if (typeof value.color !== "string") throw new Error(`Invalid page: ${where}.color must be a string.`);
  if (!isFiniteNumber(value.width)) throw new Error(`Invalid page: ${where}.width must be a number.`);
  const points = value.points;
  if (!Array.isArray(points) || !points.every(isFiniteNumber)) {
    throw new Error(`Invalid page: ${where}.points must be an array of numbers.`);
  }
  if (points.length % 3 !== 0) {
    throw new Error(`Invalid page: ${where}.points length must be a multiple of 3 (x, y, pressure).`);
  }
}

function checkPageV1(data: Record<string, unknown>): Page {
  if (!isFiniteNumber(data.width) || !isFiniteNumber(data.height)) {
    throw new Error("Invalid page: width and height must be numbers.");
  }
  if (typeof data.background !== "string" || !BACKGROUNDS.includes(data.background)) {
    throw new Error('Invalid page: background must be "plain", "lined" or "grid".');
  }
  if (!Array.isArray(data.strokes)) throw new Error("Invalid page: strokes must be an array.");
  data.strokes.forEach(checkStroke);
  return data as unknown as Page;
}

/**
 * Checks saved page data and upgrades it to the current version.
 * Throws an Error for a bad shape or an unknown or newer version.
 */
export function migratePage(data: unknown): Page {
  if (!isRecord(data)) throw new Error("Invalid page: expected an object.");
  const version = data.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new Error(`Unknown page version: ${String(version)}.`);
  }
  if (version > PAGE_VERSION) {
    throw new Error(
      `Page version ${version} is newer than this library supports (${PAGE_VERSION}). Update niu-ink.`,
    );
  }

  const current = data;
  // Upgrade older versions one step at a time, so each step only knows about
  // its neighbour. There are none yet. When v2 arrives, add here:
  //   if (current.version === 1) { current = upgradeV1ToV2(current); }
  // and move checkPageV1 to run on the matching version only.

  return checkPageV1(current);
}

import { useCallback, useMemo, useReducer } from "react";
import type { Page } from "./page";

/** Most undo steps kept. */
export const MAX_HISTORY = 100;

export interface InkHistory {
  past: Page[];
  present: Page;
  future: Page[];
}

// Plain functions: a host with its own state can use these directly.
// None of them mutate their input.

export function createHistory(page: Page): InkHistory {
  return { past: [], present: page, future: [] };
}

/** Make `page` the current page. One call is one undo step; clears redo. */
export function pushHistory(h: InkHistory, page: Page): InkHistory {
  if (page === h.present) return h;
  const past = [...h.past, h.present];
  if (past.length > MAX_HISTORY) past.splice(0, past.length - MAX_HISTORY);
  return { past, present: page, future: [] };
}

export function undoHistory(h: InkHistory): InkHistory {
  if (h.past.length === 0) return h;
  return {
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future],
  };
}

export function redoHistory(h: InkHistory): InkHistory {
  if (h.future.length === 0) return h;
  return {
    past: [...h.past, h.present],
    present: h.future[0],
    future: h.future.slice(1),
  };
}

/** Replace the page and forget all history. */
export function resetHistory(page: Page): InkHistory {
  return createHistory(page);
}

type Action =
  | { type: "change"; page: Page }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; page: Page };

function reducer(h: InkHistory, a: Action): InkHistory {
  switch (a.type) {
    case "change":
      return pushHistory(h, a.page);
    case "undo":
      return undoHistory(h);
    case "redo":
      return redoHistory(h);
    case "reset":
      return resetHistory(a.page);
  }
}

export function useInkHistory(initial: Page) {
  const [history, dispatch] = useReducer(reducer, initial, createHistory);
  const onChange = useCallback(
    (page: Page) => dispatch({ type: "change", page }),
    [],
  );
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);
  const reset = useCallback(
    (page: Page) => dispatch({ type: "reset", page }),
    [],
  );
  return useMemo(
    () => ({
      page: history.present,
      onChange,
      undo,
      redo,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      reset,
    }),
    [history, onChange, undo, redo, reset],
  );
}

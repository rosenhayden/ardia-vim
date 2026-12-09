// Decides what a key does (route) and what an action does (effectsFor). Pure: the DOM work lives in
// effects.ts, which carries out the Effect values these return.

import type { ActionId } from "./bindings.ts";
import { BACKSPACE, ENTER, ESC } from "./keys.ts";
import type { Relayed } from "../shared/protocol.ts";

export type Mode = "normal" | "insert" | "hints";

export type KeyContext = {
  mode: Mode;
  token: string | null; // from keyToken; null means a modifier, IME or a named key
  editable: boolean; // focus is in something that takes typing
  ownUi: boolean; // the event came from ardia-vim's own find bar
  pending: boolean; // a count or sequence is half typed
  helpOpen: boolean;
};

export type Route =
  | { kind: "pass" } // the page gets the key
  | { kind: "blur" } // Esc in a text field: drop focus, and let the page see the Esc too
  | { kind: "leaveInsert" }
  | { kind: "hintKey"; key: string }
  | { kind: "cancelHints" }
  | { kind: "reset" } // Esc in normal mode with something to clear
  | { kind: "parse"; key: string };

export function route(c: KeyContext): Route {
  if (c.ownUi) return { kind: "pass" };
  if (c.token === null) return c.mode === "hints" ? { kind: "cancelHints" } : { kind: "pass" };
  if (c.mode === "hints") {
    if (c.token === ESC) return { kind: "cancelHints" };
    if (c.token === ENTER) return { kind: "cancelHints" };
    return { kind: "hintKey", key: c.token };
  }
  if (c.mode === "insert") return c.token === ESC ? { kind: "leaveInsert" } : { kind: "pass" };
  if (c.editable) return c.token === ESC ? { kind: "blur" } : { kind: "pass" };
  if (c.token === ESC) return c.pending || c.helpOpen ? { kind: "reset" } : { kind: "pass" };
  if (c.token === BACKSPACE || c.token === ENTER) return { kind: "pass" };
  return { kind: "parse", key: c.token };
}

export type ScrollUnit = "step" | "halfPage";

export type Effect =
  | { type: "scrollBy"; axis: "x" | "y"; amount: number; unit: ScrollUnit }
  | { type: "scrollTo"; edge: "top" | "bottom" }
  | { type: "history"; delta: number }
  | { type: "reload" }
  | { type: "hints"; newTab: boolean }
  | { type: "copyUrl"; relayFallback: boolean }
  | { type: "focusInput"; index: number }
  | { type: "pageFind" }
  | { type: "pageFindAgain"; backwards: boolean }
  | { type: "insertMode" }
  | { type: "help" }
  | { type: "relay"; relayed: Relayed; label: string }
  | { type: "message"; text: string };

export type DispatchOptions = {
  relay: boolean; // the ardia-vim plugin is set up to run browser-level commands
};

const MAX_REPEAT = 20;
const repeat = (count: number | null) => Math.max(1, Math.min(count ?? 1, MAX_REPEAT));

const RELAYED: Partial<Record<ActionId, { command: string; label: string }>> = {
  nextTab: { command: "nextTab", label: "next tab" },
  previousTab: { command: "previousTab", label: "previous tab" },
  lastTab: { command: "selectLastTab", label: "last tab" },
  closeTab: { command: "closeTab", label: "close tab" },
  reopenClosedTab: { command: "reopenClosedTab", label: "reopen closed tab" },
  newTab: { command: "newTab", label: "new tab" },
  commandBar: { command: "focusCommandBar", label: "command bar" },
  searchTabs: { command: "searchTabs", label: "search tabs" },
  duplicateTab: { command: "duplicateTab", label: "duplicate tab" },
  togglePin: { command: "togglePinnedRow", label: "pin tab" },
  reader: { command: "toggleReader", label: "reader" },
  zoomIn: { command: "zoomIn", label: "zoom in" },
  zoomOut: { command: "zoomOut", label: "zoom out" },
  zoomReset: { command: "zoomReset", label: "actual size" },
  nextPane: { command: "focusNextPane", label: "next pane" },
  previousPane: { command: "focusPreviousPane", label: "previous pane" },
  splitRight: { command: "openSplitPane", label: "split pane" },
  splitBelow: { command: "openSplitPaneBelow", label: "split pane below" },
  find: { command: "findInPage", label: "find" },
  findNext: { command: "findNext", label: "find next" },
  findPrevious: { command: "findPrevious", label: "find previous" },
};

function relay(command: string, label: string, options: DispatchOptions, arg?: string, times = 1): Effect {
  if (!options.relay) return { type: "message", text: `${label} needs the ardia-vim plugin` };
  const relayed: Relayed = arg === undefined ? { command } : { command, arg };
  if (times > 1) relayed.times = times;
  return { type: "relay", relayed, label };
}

// `keys` is the sequence that ran, for the few actions whose count means something different per key
// (a count on gt picks a tab; on K it moves that many tabs).
export function effectsFor(action: ActionId, count: number | null, options: DispatchOptions, keys = ""): Effect[] {
  const n = repeat(count);
  switch (action) {
    case "scrollDown":
      return [{ type: "scrollBy", axis: "y", amount: n, unit: "step" }];
    case "scrollUp":
      return [{ type: "scrollBy", axis: "y", amount: -n, unit: "step" }];
    case "scrollRight":
      return [{ type: "scrollBy", axis: "x", amount: n, unit: "step" }];
    case "scrollLeft":
      return [{ type: "scrollBy", axis: "x", amount: -n, unit: "step" }];
    case "halfPageDown":
      return [{ type: "scrollBy", axis: "y", amount: n, unit: "halfPage" }];
    case "halfPageUp":
      return [{ type: "scrollBy", axis: "y", amount: -n, unit: "halfPage" }];
    case "scrollTop":
      return [{ type: "scrollTo", edge: "top" }];
    case "scrollBottom":
      return [{ type: "scrollTo", edge: "bottom" }];
    case "back":
      return [{ type: "history", delta: -n }];
    case "forward":
      return [{ type: "history", delta: n }];
    case "reload":
      return [{ type: "reload" }];
    case "hint":
      return [{ type: "hints", newTab: false }];
    case "hintNewTab":
      return [{ type: "hints", newTab: true }];
    case "copyUrl":
      return [{ type: "copyUrl", relayFallback: options.relay }];
    case "focusInput":
      return [{ type: "focusInput", index: n - 1 }];
    case "insertMode":
      return [{ type: "insertMode" }];
    case "help":
      return [{ type: "help" }];
    case "find":
      return options.relay ? [relay("findInPage", "find", options)] : [{ type: "pageFind" }];
    case "findNext":
    case "findPrevious":
      if (!options.relay) return [{ type: "pageFindAgain", backwards: action === "findPrevious" }];
      return [relay(RELAYED[action]!.command, RELAYED[action]!.label, options, undefined, n)];
    case "firstTab":
      return [relay("selectTab", "first tab", options, "1")];
    case "nextTab":
      // {count}gt goes to tab {count}, as in Vim; Ardia's selectTab knows tabs 1-8.
      if (keys === "gt" && count !== null) {
        if (count >= 1 && count <= 8) return [relay("selectTab", `tab ${count}`, options, String(count))];
        return [{ type: "message", text: "Ardia can select tabs 1-8 by number" }];
      }
      return [relay("nextTab", "next tab", options, undefined, n)];
    case "previousTab":
      return [relay("previousTab", "previous tab", options, undefined, n)];
    case "closeTab":
    case "reopenClosedTab":
    case "newTab":
    case "commandBar":
    case "searchTabs":
    case "duplicateTab":
    case "togglePin":
    case "reader":
    case "nextPane":
    case "previousPane":
    case "splitRight":
    case "splitBelow":
    case "lastTab":
      // One at a time, whatever the count: 5x closing five tabs is too easy to do by accident.
      return [relay(RELAYED[action]!.command, RELAYED[action]!.label, options)];
    case "zoomIn":
    case "zoomOut":
      return [relay(RELAYED[action]!.command, RELAYED[action]!.label, options, undefined, Math.min(n, 8))];
    case "zoomReset":
      return [relay("zoomReset", "actual size", options)];
  }
}

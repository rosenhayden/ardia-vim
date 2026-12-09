// The default key map. Keys are written as typed: "G" is shift+g, "$" is shift+4.
// Every binding is either handled in the page ("page") or relayed to Ardia by the plugin ("ardia").

export type ActionId =
  | "scrollDown"
  | "scrollUp"
  | "scrollLeft"
  | "scrollRight"
  | "halfPageDown"
  | "halfPageUp"
  | "scrollTop"
  | "scrollBottom"
  | "back"
  | "forward"
  | "reload"
  | "hint"
  | "hintNewTab"
  | "copyUrl"
  | "focusInput"
  | "find"
  | "findNext"
  | "findPrevious"
  | "insertMode"
  | "help"
  | "nextTab"
  | "previousTab"
  | "firstTab"
  | "lastTab"
  | "closeTab"
  | "reopenClosedTab"
  | "newTab"
  | "commandBar"
  | "searchTabs"
  | "duplicateTab"
  | "togglePin"
  | "reader"
  | "zoomIn"
  | "zoomOut"
  | "zoomReset"
  | "nextPane"
  | "previousPane"
  | "splitRight"
  | "splitBelow";

export type Group = "Scrolling" | "Pages" | "Links and input" | "Find" | "Modes" | "Tabs" | "Split view" | "View";

export type Binding = {
  keys: string; // the sequence, one character per key
  action: ActionId;
  description: string;
  group: Group;
  where: "page" | "ardia";
  count?: string; // what a count prefix does, when it does something
};

export const BINDINGS: readonly Binding[] = [
  { keys: "j", action: "scrollDown", description: "Scroll down", group: "Scrolling", where: "page", count: "that many steps" },
  { keys: "k", action: "scrollUp", description: "Scroll up", group: "Scrolling", where: "page", count: "that many steps" },
  { keys: "h", action: "scrollLeft", description: "Scroll left", group: "Scrolling", where: "page", count: "that many steps" },
  { keys: "l", action: "scrollRight", description: "Scroll right", group: "Scrolling", where: "page", count: "that many steps" },
  { keys: "d", action: "halfPageDown", description: "Half a page down", group: "Scrolling", where: "page", count: "that many half pages" },
  { keys: "u", action: "halfPageUp", description: "Half a page up", group: "Scrolling", where: "page", count: "that many half pages" },
  { keys: "gg", action: "scrollTop", description: "Top of the page", group: "Scrolling", where: "page" },
  { keys: "G", action: "scrollBottom", description: "Bottom of the page", group: "Scrolling", where: "page" },

  { keys: "H", action: "back", description: "Back", group: "Pages", where: "page", count: "that many pages back" },
  { keys: "L", action: "forward", description: "Forward", group: "Pages", where: "page", count: "that many pages forward" },
  { keys: "r", action: "reload", description: "Reload", group: "Pages", where: "page" },
  { keys: "yy", action: "copyUrl", description: "Copy the page's URL", group: "Pages", where: "page" },

  { keys: "f", action: "hint", description: "Follow a link or press a button", group: "Links and input", where: "page" },
  { keys: "F", action: "hintNewTab", description: "Open a link in a new tab", group: "Links and input", where: "page" },
  { keys: "gi", action: "focusInput", description: "Focus the first text field", group: "Links and input", where: "page", count: "the nth field" },

  { keys: "/", action: "find", description: "Find in page", group: "Find", where: "ardia" },
  { keys: "n", action: "findNext", description: "Next match", group: "Find", where: "ardia" },
  { keys: "N", action: "findPrevious", description: "Previous match", group: "Find", where: "ardia" },

  { keys: "i", action: "insertMode", description: "Insert mode: pass every key to the page until Esc", group: "Modes", where: "page" },
  { keys: "?", action: "help", description: "Show this help", group: "Modes", where: "page" },

  { keys: "K", action: "nextTab", description: "Next tab", group: "Tabs", where: "ardia", count: "that many tabs" },
  { keys: "J", action: "previousTab", description: "Previous tab", group: "Tabs", where: "ardia", count: "that many tabs" },
  { keys: "gt", action: "nextTab", description: "Next tab", group: "Tabs", where: "ardia", count: "tab n (1-8)" },
  { keys: "gT", action: "previousTab", description: "Previous tab", group: "Tabs", where: "ardia", count: "that many tabs" },
  { keys: "g0", action: "firstTab", description: "First tab", group: "Tabs", where: "ardia" },
  { keys: "g$", action: "lastTab", description: "Last tab", group: "Tabs", where: "ardia" },
  { keys: "x", action: "closeTab", description: "Close tab", group: "Tabs", where: "ardia" },
  { keys: "X", action: "reopenClosedTab", description: "Reopen closed tab", group: "Tabs", where: "ardia" },
  { keys: "t", action: "newTab", description: "New tab", group: "Tabs", where: "ardia" },
  { keys: ":", action: "commandBar", description: "Command bar", group: "Tabs", where: "ardia" },
  { keys: "o", action: "searchTabs", description: "Search tabs", group: "Tabs", where: "ardia" },
  { keys: "yt", action: "duplicateTab", description: "Duplicate tab", group: "Tabs", where: "ardia" },
  { keys: "gp", action: "togglePin", description: "Pin or unpin tab", group: "Tabs", where: "ardia" },

  { keys: "ww", action: "nextPane", description: "Focus next split pane", group: "Split view", where: "ardia" },
  { keys: "wp", action: "previousPane", description: "Focus previous split pane", group: "Split view", where: "ardia" },
  { keys: "wv", action: "splitRight", description: "Open a split pane beside", group: "Split view", where: "ardia" },
  { keys: "ws", action: "splitBelow", description: "Open a split pane below", group: "Split view", where: "ardia" },

  { keys: "gr", action: "reader", description: "Toggle reader", group: "View", where: "ardia" },
  { keys: "zi", action: "zoomIn", description: "Zoom in", group: "View", where: "ardia" },
  { keys: "zo", action: "zoomOut", description: "Zoom out", group: "View", where: "ardia" },
  { keys: "z0", action: "zoomReset", description: "Actual size", group: "View", where: "ardia" },
];

// Split a binding's key string into keys. Every key is one character.
export const keysOf = (binding: Binding): string[] => [...binding.keys];

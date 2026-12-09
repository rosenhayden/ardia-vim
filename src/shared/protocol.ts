// The page -> Ardia relay.
//
// Manifest 2 plugins can't run code in web pages and userscripts get no GM_* or extension APIs, so the
// userscript signals the plugin through the one thing both can see: the tab's URL. It swaps the fragment
// to `#ardia-vim:<command>[:<arg>][*<times>]` with history.replaceState and puts the real URL straight back in the
// same task. Ardia reports both as same-document `tab.navigated` events, and the plugin runs the command.
// replaceState adds no back/forward entry and fires no hashchange or popstate.

export const MARKER = "ardia-vim";

// Ardia command ids the plugin will run for a page, with the args each accepts (null: none).
// Anything else in a marker is ignored.
export const RELAYED_COMMANDS: Readonly<Record<string, readonly string[] | null>> = {
  nextTab: null,
  previousTab: null,
  selectTab: ["1", "2", "3", "4", "5", "6", "7", "8"],
  selectLastTab: null,
  closeTab: null,
  reopenClosedTab: null,
  newTab: null,
  focusCommandBar: null,
  searchTabs: null,
  duplicateTab: null,
  togglePinnedRow: null,
  toggleReader: null,
  copyUrl: null,
  findInPage: null,
  findNext: null,
  findPrevious: null,
  zoomIn: null,
  zoomOut: null,
  zoomReset: null,
  focusNextPane: null,
  focusPreviousPane: null,
  openSplitPane: null,
  openSplitPaneBelow: null,
};

export type Relayed = { command: string; arg?: string; times?: number };

export const MAX_TIMES = 20;

export function isRelayed(command: string, arg?: string): boolean {
  if (!Object.hasOwn(RELAYED_COMMANDS, command)) return false;
  const args = RELAYED_COMMANDS[command];
  return args === null ? arg === undefined : arg !== undefined && args.includes(arg);
}

// The fragment (without '#') that carries a command.
export function encodeMarker({ command, arg, times }: Relayed): string {
  if (!isRelayed(command, arg)) throw new Error(`ardia-vim doesn't relay ${command}${arg ? `:${arg}` : ""}`);
  const base = arg === undefined ? `${MARKER}:${command}` : `${MARKER}:${command}:${arg}`;
  if (times === undefined || times === 1) return base;
  if (!Number.isInteger(times) || times < 1 || times > MAX_TIMES) throw new Error(`times must be 1-${MAX_TIMES}`);
  return `${base}*${times}`;
}

// The URL to swap in: the current URL with its fragment replaced by the marker.
export function markerUrl(href: string, relayed: Relayed): string {
  const hash = href.indexOf("#");
  return `${hash < 0 ? href : href.slice(0, hash)}#${encodeMarker(relayed)}`;
}

// The command a navigated URL carries, or null when it isn't an exact, allowed marker.
export function decodeMarker(url: string): Relayed | null {
  const hash = url.indexOf("#");
  if (hash < 0) return null;
  const fragment = url.slice(hash + 1);
  const star = /^(.*)\*([1-9][0-9]?)$/.exec(fragment);
  const times = star ? Number(star[2]) : 1;
  if (times > MAX_TIMES) return null;
  const parts = (star ? star[1] : fragment).split(":");
  if (parts[0] !== MARKER || parts.length < 2 || parts.length > 3) return null;
  const [, command, arg] = parts;
  if (!isRelayed(command, arg)) return null;
  const relayed: Relayed = arg === undefined ? { command } : { command, arg };
  if (times > 1) relayed.times = times;
  return relayed;
}

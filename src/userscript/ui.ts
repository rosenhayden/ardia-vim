// Everything ardia-vim draws: the status pill, link hints, the help sheet and the in-page find bar.
// It all lives in one closed shadow root so page styles can't reach it and it can't leak out.

import { BINDINGS, type Group } from "./bindings.ts";
import { pageIsDark } from "./theme.ts";

const STYLE = `
:host { all: initial; }
.layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;
  font: 500 12px/1.3 ui-sans-serif, -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif; }
.light { --bg: #ffffff; --fg: #1d1d1f; --muted: #6e6e73; --line: rgba(0,0,0,.12); --key-bg: #f2f2f4; --shadow: 0 8px 30px rgba(0,0,0,.18); --accent: #b45309; }
.dark  { --bg: #1f1f22; --fg: #f2f2f4; --muted: #a1a1a8; --line: rgba(255,255,255,.14); --key-bg: #2c2c31; --shadow: 0 8px 30px rgba(0,0,0,.6); --accent: #fbbf24; }

.status { position: fixed; right: 12px; bottom: 12px; padding: 5px 10px; border-radius: 8px;
  background: var(--bg); color: var(--fg); border: 1px solid var(--line); box-shadow: var(--shadow);
  font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12px; max-width: 60vw;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.status[hidden] { display: none; }

/* Hint labels carry their own background and border, so they read on light and dark pages alike. */
.hint { position: fixed; padding: 1px 4px; border-radius: 4px; white-space: nowrap;
  background: #ffd84d; color: #111111; border: 1px solid #5c4600;
  box-shadow: 0 1px 3px rgba(0,0,0,.45), 0 0 0 1px rgba(255,255,255,.55);
  font: 700 11px/1.25 ui-monospace, "SF Mono", Menlo, monospace; text-transform: uppercase; letter-spacing: .03em; }
.hint .typed { color: #8a6d00; }
.hint.new-tab { background: #9be7ff; border-color: #00475c; }
.hint.new-tab .typed { color: #0a6c88; }

.help { position: fixed; inset: 0; display: grid; place-items: center; pointer-events: auto;
  background: rgba(0,0,0,.35); }
.sheet { background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 14px;
  box-shadow: var(--shadow); padding: 18px 22px 20px; width: min(860px, calc(100vw - 32px));
  max-height: calc(100vh - 48px); overflow: auto; box-sizing: border-box; }
.sheet header { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 10px; }
.sheet h1 { font-size: 15px; font-weight: 650; margin: 0; }
.sheet header span { color: var(--muted); font-size: 12px; }
.groups { columns: 2 300px; column-gap: 28px; }
.group { break-inside: avoid; margin: 0 0 14px; }
.group h2 { font-size: 11px; font-weight: 650; text-transform: uppercase; letter-spacing: .06em;
  color: var(--accent); margin: 0 0 6px; }
.row { display: flex; gap: 10px; align-items: baseline; padding: 2px 0; }
.keys { min-width: 54px; display: flex; gap: 3px; }
kbd { font: 600 11px/1 ui-monospace, "SF Mono", Menlo, monospace; padding: 3px 5px; border-radius: 4px;
  background: var(--key-bg); border: 1px solid var(--line); color: var(--fg); }
.desc { color: var(--fg); font-size: 12.5px; }
.tag { color: var(--muted); font-size: 11px; margin-left: 4px; }
.note { color: var(--muted); font-size: 11.5px; margin-top: 6px; line-height: 1.45; }

.find { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); pointer-events: auto;
  display: flex; gap: 8px; align-items: center; padding: 6px 8px 6px 12px; border-radius: 10px;
  background: var(--bg); color: var(--fg); border: 1px solid var(--line); box-shadow: var(--shadow); }
.find input { all: unset; width: 260px; font: 13px/1.4 ui-sans-serif, -apple-system, sans-serif; color: var(--fg); }
.find span { color: var(--muted); font-size: 11px; }
`;

let host: HTMLElement | null = null;
let shadow: ShadowRoot | null = null;
let layer: HTMLDivElement | null = null;

function ensureLayer(): HTMLDivElement {
  if (layer && host?.isConnected) {
    layer.className = `layer ${pageIsDark() ? "dark" : "light"}`;
    return layer;
  }
  host = document.createElement("ardia-vim-ui");
  shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  layer = document.createElement("div");
  layer.className = `layer ${pageIsDark() ? "dark" : "light"}`;
  shadow.append(style, layer);
  if (document.body) document.body.after(host);
  else document.documentElement.append(host);
  return layer;
}

// True when an event came from inside ardia-vim's own UI.
export function isOwnUi(event: Event): boolean {
  return host !== null && event.composedPath().includes(host);
}

// --- status pill ---------------------------------------------------------------------------------

let statusEl: HTMLDivElement | null = null;
let statusTimer: ReturnType<typeof setTimeout> | undefined;
let sticky = "";

function statusNode(): HTMLDivElement {
  const parent = ensureLayer();
  if (!statusEl || statusEl.parentNode !== parent) {
    statusEl = document.createElement("div");
    statusEl.className = "status";
    statusEl.hidden = true;
    parent.append(statusEl);
  }
  return statusEl;
}

// What stays up while it's true: the half-typed keys, or the mode.
export function setStatus(text: string): void {
  sticky = text;
  if (statusTimer !== undefined) return; // a message is showing; it restores the status when it ends
  if (!text && !statusEl) return;
  const node = statusNode();
  node.textContent = text;
  node.hidden = !text;
}

// A short message that fades back to the status.
export function flash(text: string, ms = 1600): void {
  const node = statusNode();
  node.textContent = text;
  node.hidden = false;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusTimer = undefined;
    node.textContent = sticky;
    node.hidden = !sticky;
  }, ms);
}

// --- hints -----------------------------------------------------------------------------------------

export type HintView = { update(typed: string, visible: readonly number[]): void; remove(): void };

export function showHints(rects: readonly DOMRect[], labels: readonly string[], newTab: boolean): HintView {
  const parent = ensureLayer();
  const box = document.createElement("div");
  const nodes = labels.map((label, i) => {
    const node = document.createElement("div");
    node.className = newTab ? "hint new-tab" : "hint";
    node.textContent = label;
    const rect = rects[i];
    node.style.left = `${Math.max(0, Math.round(rect.left - 2))}px`;
    node.style.top = `${Math.max(0, Math.round(rect.top - 2))}px`;
    box.append(node);
    return node;
  });
  parent.append(box);
  return {
    update(typed, visible) {
      const shown = new Set(visible);
      nodes.forEach((node, i) => {
        node.replaceChildren();
        const typedPart = document.createElement("span");
        typedPart.className = "typed";
        typedPart.textContent = labels[i].slice(0, typed.length);
        node.append(typedPart, labels[i].slice(typed.length));
        node.style.display = shown.has(i) ? "" : "none";
      });
    },
    remove() {
      box.remove();
    },
  };
}

// --- help ------------------------------------------------------------------------------------------

let helpEl: HTMLDivElement | null = null;

export function helpOpen(): boolean {
  return helpEl !== null && helpEl.isConnected;
}

export function closeHelp(): void {
  helpEl?.remove();
  helpEl = null;
}

export function toggleHelp(relay: boolean): void {
  if (helpOpen()) return closeHelp();
  const parent = ensureLayer();
  helpEl = document.createElement("div");
  helpEl.className = "help";
  helpEl.addEventListener("click", (event) => {
    if (event.target === helpEl) closeHelp();
  });
  const sheet = document.createElement("div");
  sheet.className = "sheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", "ardia-vim keys");

  const header = document.createElement("header");
  const title = document.createElement("h1");
  title.textContent = "ardia-vim";
  const hint = document.createElement("span");
  hint.textContent = "Esc or ? to close";
  header.append(title, hint);

  const groups = document.createElement("div");
  groups.className = "groups";
  const byGroup = new Map<Group, typeof BINDINGS[number][]>();
  for (const binding of BINDINGS) byGroup.set(binding.group, [...(byGroup.get(binding.group) ?? []), binding]);
  for (const [group, bindings] of byGroup) {
    const section = document.createElement("section");
    section.className = "group";
    const h2 = document.createElement("h2");
    h2.textContent = group;
    section.append(h2);
    for (const binding of bindings) {
      const row = document.createElement("div");
      row.className = "row";
      const keys = document.createElement("span");
      keys.className = "keys";
      const kbd = document.createElement("kbd");
      kbd.textContent = binding.keys;
      keys.append(kbd);
      const desc = document.createElement("span");
      desc.className = "desc";
      desc.textContent = binding.description;
      if (binding.where === "ardia") {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = relay ? "· Ardia" : binding.group === "Find" ? "· in page" : "· needs plugin";
        desc.append(tag);
      }
      row.append(keys, desc);
      section.append(row);
    }
    groups.append(section);
  }

  const note = document.createElement("p");
  note.className = "note";
  note.textContent =
    "A number first repeats a key (5j) or picks a tab (3gt). Keys go to the page while a text field has focus; Esc leaves it. Keys held with Cmd, Ctrl or Option are never taken.";
  sheet.append(header, groups, note);
  helpEl.append(sheet);
  parent.append(helpEl);
}

// --- in-page find (used when the plugin relay is off) ---------------------------------------------

let findEl: HTMLDivElement | null = null;
let lastQuery = "";

type WindowWithFind = Window & {
  find?(text: string, caseSensitive?: boolean, backwards?: boolean, wrap?: boolean): boolean;
};

export function findAgain(backwards: boolean): boolean {
  const w = window as WindowWithFind;
  if (!lastQuery || typeof w.find !== "function") return false;
  const caseSensitive = lastQuery !== lastQuery.toLowerCase();
  return w.find(lastQuery, caseSensitive, backwards, true);
}

export function lastFindQuery(): string {
  return lastQuery;
}

export function openFind(): void {
  if (findEl?.isConnected) {
    findEl.querySelector("input")?.focus();
    return;
  }
  const parent = ensureLayer();
  findEl = document.createElement("div");
  findEl.className = "find";
  const input = document.createElement("input");
  input.placeholder = "Find in page";
  input.value = lastQuery;
  const count = document.createElement("span");
  count.textContent = "Enter: next · ⇧Enter: previous · Esc";
  const close = () => {
    findEl?.remove();
    findEl = null;
  };
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Enter") {
      event.preventDefault();
      lastQuery = input.value;
      const found = findAgain(event.shiftKey);
      count.textContent = found ? "Enter: next · ⇧Enter: previous · Esc" : "No matches";
      if (found) close(); // leave the match selected; n and N keep going
    }
  });
  findEl.append(input, count);
  parent.append(findEl);
  input.focus();
  input.select();
}

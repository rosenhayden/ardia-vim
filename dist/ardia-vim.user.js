// ==UserScript==
// @name         ardia-vim
// @namespace    ardia-vim
// @version      0.1.0
// @description  Vim-style keys for Ardia: scrolling, link hints, find, and tabs and split panes through the ardia-vim plugin.
// @match        <all_urls>
// @exclude-match https://mail.google.com/*
// @exclude-match https://docs.google.com/*
// @exclude-match https://www.figma.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// @grant        none
// ==/UserScript==

// Built from src/userscript by scripts/build.mjs; edit the source and run `npm run build`.
"use strict";
(() => {
  // src/userscript/bindings.ts
  var BINDINGS = [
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
    { keys: "z0", action: "zoomReset", description: "Actual size", group: "View", where: "ardia" }
  ];

  // src/userscript/config.ts
  var CONFIG = {
    // Relay browser-level keys (tabs, split panes, Ardia's find bar, zoom, reader) to the ardia-vim plugin.
    // Turn this off if you only install the userscript: those keys then say they need the plugin, and
    // "/", "n" and "N" use a simple in-page find instead of Ardia's.
    relay: true,
    // Sites where ardia-vim does nothing and every key goes to the page. Chrome match patterns; they also
    // become @exclude-match lines in the userscript header, so Ardia doesn't even inject there.
    exclude: [
      "https://mail.google.com/*",
      "https://docs.google.com/*",
      "https://www.figma.com/*"
    ],
    scrollStep: 70,
    // pixels per j/k/h/l
    smoothScroll: true,
    // glide instead of jumping (off anyway when the system asks for reduced motion)
    scrollEasing: 40,
    // ms; lower is snappier, higher is floatier (a single j settles in ~6.6x this)
    sequenceTimeout: 1200,
    // ms before a half-typed sequence (g, y, w, z) is dropped
    hintAlphabet: "sadfjklewcmpgh"
  };

  // src/userscript/keys.ts
  var ESC = "<Esc>";
  var BACKSPACE = "<BS>";
  var ENTER = "<CR>";
  function keyToken(event) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return null;
    if (event.key === "Escape") return ESC;
    if (event.key === "Backspace") return BACKSPACE;
    if (event.key === "Enter") return ENTER;
    if (event.key.length !== 1 || event.key === " ") return null;
    return event.key;
  }
  var NON_TEXT_INPUTS = /* @__PURE__ */ new Set(["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"]);
  var TEXT_ROLES = /* @__PURE__ */ new Set(["textbox", "searchbox", "combobox", "spinbutton"]);
  function isEditable(element) {
    if (!element) return false;
    if (element.isContentEditable) return true;
    const tag = element.tagName.toLowerCase();
    if (tag === "textarea" || tag === "select") return true;
    if (tag === "input") return !NON_TEXT_INPUTS.has((element.type || element.getAttribute("type") || "text").toLowerCase());
    const role = element.getAttribute("role");
    return role !== null && TEXT_ROLES.has(role.toLowerCase());
  }

  // src/userscript/dispatch.ts
  function route(c) {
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
  var MAX_REPEAT = 20;
  var repeat = (count) => Math.max(1, Math.min(count ?? 1, MAX_REPEAT));
  var RELAYED = {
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
    findPrevious: { command: "findPrevious", label: "find previous" }
  };
  function relay(command, label, options, arg, times = 1) {
    if (!options.relay) return { type: "message", text: `${label} needs the ardia-vim plugin` };
    const relayed = arg === void 0 ? { command } : { command, arg };
    if (times > 1) relayed.times = times;
    return { type: "relay", relayed, label };
  }
  function effectsFor(action, count, options, keys2 = "") {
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
        return [relay(RELAYED[action].command, RELAYED[action].label, options, void 0, n)];
      case "firstTab":
        return [relay("selectTab", "first tab", options, "1")];
      case "nextTab":
        if (keys2 === "gt" && count !== null) {
          if (count >= 1 && count <= 8) return [relay("selectTab", `tab ${count}`, options, String(count))];
          return [{ type: "message", text: "Ardia can select tabs 1-8 by number" }];
        }
        return [relay("nextTab", "next tab", options, void 0, n)];
      case "previousTab":
        return [relay("previousTab", "previous tab", options, void 0, n)];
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
        return [relay(RELAYED[action].command, RELAYED[action].label, options)];
      case "zoomIn":
      case "zoomOut":
        return [relay(RELAYED[action].command, RELAYED[action].label, options, void 0, Math.min(n, 8))];
      case "zoomReset":
        return [relay("zoomReset", "actual size", options)];
    }
  }

  // src/shared/protocol.ts
  var MARKER = "ardia-vim";
  var RELAYED_COMMANDS = {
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
    openSplitPaneBelow: null
  };
  var MAX_TIMES = 20;
  function isRelayed(command, arg) {
    if (!Object.hasOwn(RELAYED_COMMANDS, command)) return false;
    const args = RELAYED_COMMANDS[command];
    return args === null ? arg === void 0 : arg !== void 0 && args.includes(arg);
  }
  function encodeMarker({ command, arg, times }) {
    if (!isRelayed(command, arg)) throw new Error(`ardia-vim doesn't relay ${command}${arg ? `:${arg}` : ""}`);
    const base = arg === void 0 ? `${MARKER}:${command}` : `${MARKER}:${command}:${arg}`;
    if (times === void 0 || times === 1) return base;
    if (!Number.isInteger(times) || times < 1 || times > MAX_TIMES) throw new Error(`times must be 1-${MAX_TIMES}`);
    return `${base}*${times}`;
  }
  function markerUrl(href, relayed) {
    const hash = href.indexOf("#");
    return `${hash < 0 ? href : href.slice(0, hash)}#${encodeMarker(relayed)}`;
  }

  // src/userscript/theme.ts
  function parseColor(value) {
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(value.trim());
    if (!m) return null;
    let a = m[4] === void 0 ? 1 : parseFloat(m[4]);
    if (m[4]?.endsWith("%")) a /= 100;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a };
  }
  function luminance({ r, g, b }) {
    const lin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  function isDarkBackground(backgrounds, schemeIsDark) {
    for (const value of backgrounds) {
      const color = parseColor(value);
      if (color && color.a >= 0.5) return luminance(color) < 0.2;
    }
    return schemeIsDark;
  }
  function pageIsDark(doc = document) {
    const backgrounds = [doc.body, doc.documentElement].filter((el) => !!el).map((el) => getComputedStyle(el).backgroundColor);
    const scheme = getComputedStyle(doc.documentElement).colorScheme || "";
    const dark = /\bdark\b/.test(scheme);
    const light = /\blight\b/.test(scheme);
    const schemeIsDark = dark && (!light || matchMedia("(prefers-color-scheme: dark)").matches);
    return isDarkBackground(backgrounds, schemeIsDark);
  }

  // src/userscript/ui.ts
  var STYLE = `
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
  var host = null;
  var shadow = null;
  var layer = null;
  function ensureLayer() {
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
  function isOwnUi(event) {
    return host !== null && event.composedPath().includes(host);
  }
  var statusEl = null;
  var statusTimer;
  var sticky = "";
  function statusNode() {
    const parent = ensureLayer();
    if (!statusEl || statusEl.parentNode !== parent) {
      statusEl = document.createElement("div");
      statusEl.className = "status";
      statusEl.hidden = true;
      parent.append(statusEl);
    }
    return statusEl;
  }
  function setStatus(text) {
    sticky = text;
    if (statusTimer !== void 0) return;
    if (!text && !statusEl) return;
    const node = statusNode();
    node.textContent = text;
    node.hidden = !text;
  }
  function flash(text, ms = 1600) {
    const node = statusNode();
    node.textContent = text;
    node.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusTimer = void 0;
      node.textContent = sticky;
      node.hidden = !sticky;
    }, ms);
  }
  function showHints(rects, labels, newTab) {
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
      update(typed, visible2) {
        const shown = new Set(visible2);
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
      }
    };
  }
  var helpEl = null;
  function helpOpen() {
    return helpEl !== null && helpEl.isConnected;
  }
  function closeHelp() {
    helpEl?.remove();
    helpEl = null;
  }
  function toggleHelp(relay2) {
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
    const byGroup = /* @__PURE__ */ new Map();
    for (const binding of BINDINGS) byGroup.set(binding.group, [...byGroup.get(binding.group) ?? [], binding]);
    for (const [group, bindings] of byGroup) {
      const section = document.createElement("section");
      section.className = "group";
      const h2 = document.createElement("h2");
      h2.textContent = group;
      section.append(h2);
      for (const binding of bindings) {
        const row = document.createElement("div");
        row.className = "row";
        const keys2 = document.createElement("span");
        keys2.className = "keys";
        const kbd = document.createElement("kbd");
        kbd.textContent = binding.keys;
        keys2.append(kbd);
        const desc = document.createElement("span");
        desc.className = "desc";
        desc.textContent = binding.description;
        if (binding.where === "ardia") {
          const tag = document.createElement("span");
          tag.className = "tag";
          tag.textContent = relay2 ? "· Ardia" : binding.group === "Find" ? "· in page" : "· needs plugin";
          desc.append(tag);
        }
        row.append(keys2, desc);
        section.append(row);
      }
      groups.append(section);
    }
    const note = document.createElement("p");
    note.className = "note";
    note.textContent = "A number first repeats a key (5j) or picks a tab (3gt). Keys go to the page while a text field has focus; Esc leaves it. Keys held with Cmd, Ctrl or Option are never taken.";
    sheet.append(header, groups, note);
    helpEl.append(sheet);
    parent.append(helpEl);
  }
  var findEl = null;
  var lastQuery = "";
  function findAgain(backwards) {
    const w = window;
    if (!lastQuery || typeof w.find !== "function") return false;
    const caseSensitive = lastQuery !== lastQuery.toLowerCase();
    return w.find(lastQuery, caseSensitive, backwards, true);
  }
  function lastFindQuery() {
    return lastQuery;
  }
  function openFind() {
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
        if (found) close();
      }
    });
    findEl.append(input, count);
    parent.append(findEl);
    input.focus();
    input.select();
  }

  // src/userscript/smooth.ts
  var SNAP = 0.5;
  var SNAP_SPEED = 20;
  var MAX_FRAME = 50;
  var DRIFT = 2;
  function clamp(value, max) {
    return Math.min(Math.max(value, 0), Math.max(max, 0));
  }
  function approach(motion, target, dtMs, easing) {
    const dt = Math.min(Math.max(dtMs, 0), MAX_FRAME);
    const w = 1 / Math.max(easing, 1);
    const a = motion.position - target;
    const b = motion.velocity + w * a;
    const decay = Math.exp(-w * dt);
    const position = target + (a + b * dt) * decay;
    const velocity = (b - w * (a + b * dt)) * decay;
    if (Math.abs(position - target) <= SNAP && Math.abs(velocity) * 1e3 <= SNAP_SPEED) return { position: target, velocity: 0 };
    return { position, velocity };
  }
  var SmoothScroller = class {
    #glides = /* @__PURE__ */ new Map();
    #running = false;
    #last = 0;
    #clock;
    #options;
    constructor(clock, options) {
      this.#clock = clock;
      this.#options = options;
    }
    // `key` identifies the scroller and axis, so presses on the same one add up.
    by(key, port, delta) {
      const glide = this.#glide(key, port);
      glide.target = clamp(glide.target + delta, port.max());
      this.#start();
    }
    to(key, port, position) {
      const glide = this.#glide(key, port);
      glide.target = clamp(position, port.max());
      this.#start();
    }
    get active() {
      return this.#glides.size > 0;
    }
    #glide(key, port) {
      const existing = this.#glides.get(key);
      if (existing && Math.abs(port.get() - existing.written) <= DRIFT) return existing;
      const here = port.get();
      const glide = { port, motion: { position: here, velocity: 0 }, target: here, written: here };
      this.#glides.set(key, glide);
      return glide;
    }
    #start() {
      if (this.#running) return;
      this.#running = true;
      this.#last = this.#clock.now();
      this.#clock.frame(() => this.#tick());
    }
    #tick() {
      const now = this.#clock.now();
      const dt = now - this.#last;
      this.#last = now;
      for (const [key, glide] of this.#glides) {
        const actual = glide.port.get();
        if (Math.abs(actual - glide.written) > DRIFT) {
          this.#glides.delete(key);
          continue;
        }
        const max = glide.port.max();
        glide.target = clamp(glide.target, max);
        glide.motion = approach(glide.motion, glide.target, dt, this.#options.easing);
        const edge = clamp(glide.motion.position, max);
        if (edge !== glide.motion.position) glide.motion = { position: edge, velocity: 0 };
        glide.port.set(glide.motion.position);
        glide.written = glide.port.get();
        if (glide.motion.position === glide.target && glide.motion.velocity === 0) this.#glides.delete(key);
      }
      if (this.#glides.size === 0) {
        this.#running = false;
        return;
      }
      this.#clock.frame(() => this.#tick());
    }
  };
  function isPage(element) {
    return element === document.scrollingElement || element === document.documentElement;
  }
  function domPort(element, axis) {
    const y = axis === "y";
    return {
      get: () => y ? element.scrollTop : element.scrollLeft,
      // "instant" overrides a page's CSS `scroll-behavior: smooth`, which would fight the animation.
      set: (position) => element.scrollTo({ [y ? "top" : "left"]: position, behavior: "instant" }),
      max: () => {
        if (isPage(element)) return y ? element.scrollHeight - window.innerHeight : element.scrollWidth - window.innerWidth;
        return y ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth;
      }
    };
  }
  var keys = /* @__PURE__ */ new WeakMap();
  function glideKey(element, axis) {
    let pair = keys.get(element);
    if (!pair) keys.set(element, pair = { x: {}, y: {} });
    return pair[axis];
  }
  function prefersReducedMotion() {
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  var domClock = {
    now: () => performance.now(),
    frame: (callback) => void requestAnimationFrame(callback)
  };

  // src/userscript/effects.ts
  function deepActiveElement(doc = document) {
    let active = doc.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active;
  }
  var SCROLLABLE = /^(auto|scroll|overlay)$/;
  function canScroll(element, axis) {
    const style = getComputedStyle(element);
    const overflow = axis === "y" ? style.overflowY : style.overflowX;
    if (!SCROLLABLE.test(overflow)) return false;
    return axis === "y" ? element.scrollHeight > element.clientHeight + 1 : element.scrollWidth > element.clientWidth + 1;
  }
  function parentOf(element) {
    if (element.parentElement) return element.parentElement;
    const root = element.getRootNode();
    return root instanceof ShadowRoot ? root.host : null;
  }
  function scrollerFrom(start2, axis, page) {
    for (let element = start2; element; element = parentOf(element)) {
      if (element === page || element === document.body) return null;
      if (canScroll(element, axis)) return element;
    }
    return null;
  }
  function pageScrolls(page, axis) {
    const hidden = (el) => !!el && getComputedStyle(el)[axis === "y" ? "overflowY" : "overflowX"] === "hidden";
    if (hidden(document.documentElement) || hidden(document.body)) return false;
    return axis === "y" ? page.scrollHeight > window.innerHeight + 1 : page.scrollWidth > window.innerWidth + 1;
  }
  function scroller(axis) {
    const page = document.scrollingElement ?? document.documentElement;
    const active = deepActiveElement();
    if (active && active !== document.body && active !== document.documentElement) {
      const around = scrollerFrom(active, axis, page);
      if (around) return around;
    }
    if (pageScrolls(page, axis)) return page;
    return scrollerFrom(document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2), axis, page) ?? page;
  }
  var glider = null;
  function smoothScroller(host2) {
    return glider ??= new SmoothScroller(domClock, { easing: host2.config.scrollEasing });
  }
  function smoothly(host2) {
    return host2.config.smoothScroll && !prefersReducedMotion();
  }
  function viewportOf(element, axis) {
    const isPage2 = element === document.scrollingElement || element === document.documentElement;
    if (isPage2) return axis === "y" ? window.innerHeight : window.innerWidth;
    return axis === "y" ? element.clientHeight : element.clientWidth;
  }
  var TEXT_INPUTS = "input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], input[type=password], input[type=number], textarea, [contenteditable=''], [contenteditable=true], [role=textbox], [role=searchbox]";
  function visible(element) {
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    const style = getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none";
  }
  function focusInput(index) {
    const fields = [...document.querySelectorAll(TEXT_INPUTS)].filter(
      (el) => visible(el) && !el.disabled && !el.readOnly
    );
    if (fields.length === 0) return flash("No text fields here");
    const field = fields[Math.min(index, fields.length - 1)];
    field.focus();
    field.scrollIntoView({ block: "nearest" });
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
      try {
        field.setSelectionRange(field.value.length, field.value.length);
      } catch {
      }
    }
  }
  function linkOf(element) {
    const anchor = element.closest("a[href], area[href]");
    if (!anchor) return null;
    const href = anchor.href;
    return /^https?:|^file:/i.test(href) ? href : null;
  }
  function press(element) {
    const rect = element.getBoundingClientRect();
    const init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, button: 0 };
    element.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerType: "mouse", isPrimary: true }));
    element.dispatchEvent(new MouseEvent("mousedown", init));
    element.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerType: "mouse", isPrimary: true }));
    element.dispatchEvent(new MouseEvent("mouseup", init));
    element.click();
  }
  function activateHint(element, newTab) {
    const href = linkOf(element);
    if (newTab && href) {
      window.open(href, "_blank", "noopener");
      return;
    }
    const tag = element.tagName.toLowerCase();
    if (isEditable(element) && tag !== "select") {
      element.focus();
      return;
    }
    if (tag === "select") {
      element.focus();
      element.showPicker?.();
      return;
    }
    element.focus({ preventScroll: true });
    press(element);
  }
  function sendToArdia(relayed) {
    const href = location.href;
    try {
      const state = history.state;
      history.replaceState(state, "", markerUrl(href, relayed));
      history.replaceState(state, "", href);
      return true;
    } catch {
      if (location.href !== href) {
        try {
          history.replaceState(history.state, "", href);
        } catch {
        }
      }
      return false;
    }
  }
  function run(effect, host2) {
    switch (effect.type) {
      case "scrollBy": {
        const element = scroller(effect.axis);
        const size = effect.unit === "step" ? host2.config.scrollStep : viewportOf(element, effect.axis) / 2;
        const delta = effect.amount * size;
        if (!smoothly(host2)) {
          element.scrollBy({ [effect.axis === "y" ? "top" : "left"]: delta, behavior: "instant" });
          return;
        }
        smoothScroller(host2).by(glideKey(element, effect.axis), domPort(element, effect.axis), delta);
        return;
      }
      case "scrollTo": {
        const element = scroller("y");
        const port = domPort(element, "y");
        const top = effect.edge === "top" ? 0 : port.max();
        if (!smoothly(host2)) {
          element.scrollTo({ top, behavior: "instant" });
          return;
        }
        smoothScroller(host2).to(glideKey(element, "y"), port, top);
        return;
      }
      case "history":
        history.go(effect.delta);
        return;
      case "reload":
        location.reload();
        return;
      case "hints":
        host2.startHints(effect.newTab);
        return;
      case "copyUrl": {
        const url = location.href;
        navigator.clipboard.writeText(url).then(
          () => flash("Copied the URL"),
          () => {
            if (effect.relayFallback && sendToArdia({ command: "copyUrl" })) flash("Copied the URL");
            else flash("Couldn't copy the URL");
          }
        );
        return;
      }
      case "focusInput":
        focusInput(effect.index);
        return;
      case "pageFind":
        openFind();
        return;
      case "pageFindAgain":
        if (!lastFindQuery()) flash("Nothing to find yet: press /");
        else if (!findAgain(effect.backwards)) flash(`No more matches for “${lastFindQuery()}”`);
        return;
      case "insertMode":
        host2.enterInsert();
        return;
      case "help":
        toggleHelp(host2.config.relay);
        return;
      case "relay":
        if (!sendToArdia(effect.relayed)) flash(`Couldn't reach Ardia from this page (${effect.label})`);
        return;
      case "message":
        flash(effect.text, 2400);
        return;
    }
  }

  // src/userscript/hints.ts
  function hintLabels(n, alphabet) {
    const chars = [...new Set(alphabet.toLowerCase())];
    if (chars.length < 2) throw new Error("the hint alphabet needs at least two characters");
    if (n <= 0) return [];
    let length = 1;
    while (chars.length ** length < n) length++;
    const labels = [];
    for (let i = 0; i < n; i++) {
      let label = "";
      let rest = i;
      for (let pos = 0; pos < length; pos++) {
        label += chars[rest % chars.length];
        rest = Math.floor(rest / chars.length);
      }
      labels.push(label);
    }
    return labels;
  }
  function hintStep(labels, typed, key) {
    const next = key === "<BS>" ? typed.slice(0, -1) : typed + key.toLowerCase();
    const visible2 = [];
    labels.forEach((label, index) => label.startsWith(next) && visible2.push(index));
    if (visible2.length === 0) return { kind: "none" };
    if (visible2.length === 1 && labels[visible2[0]] === next) return { kind: "pick", index: visible2[0] };
    return { kind: "narrow", typed: next, visible: visible2 };
  }
  var HINTABLE = [
    "a[href]",
    "area[href]",
    "button",
    "summary",
    "select",
    "textarea",
    "input:not([type=hidden])",
    "label[for]",
    "[role=button]",
    "[role=link]",
    "[role=tab]",
    "[role=menuitem]",
    "[role=menuitemcheckbox]",
    "[role=menuitemradio]",
    "[role=option]",
    "[role=checkbox]",
    "[role=radio]",
    "[role=switch]",
    "[role=treeitem]",
    "[contenteditable='']",
    "[contenteditable=true]",
    "[onclick]"
  ].join(",");
  var MAX_HINTS = 600;
  function visibleRect(element, viewW, viewH) {
    for (const rect of element.getClientRects()) {
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.bottom <= 0 || rect.right <= 0 || rect.top >= viewH || rect.left >= viewW) continue;
      return rect;
    }
    return null;
  }
  function onTop(element, rect, root) {
    const points = [
      [rect.left + rect.width / 2, rect.top + rect.height / 2],
      [rect.left + Math.min(4, rect.width / 2), rect.top + Math.min(4, rect.height / 2)]
    ];
    for (const [x, y] of points) {
      const hit = root.elementFromPoint(x, y);
      if (hit && (hit === element || element.contains(hit) || hit.contains(element))) return true;
    }
    return false;
  }
  function collectTargets(doc = document) {
    const viewW = doc.documentElement.clientWidth || window.innerWidth;
    const viewH = doc.documentElement.clientHeight || window.innerHeight;
    const found = [];
    const seen = /* @__PURE__ */ new Set();
    const visit = (root) => {
      for (const element of root.querySelectorAll(HINTABLE)) {
        if (found.length >= MAX_HINTS) return;
        if (seen.has(element)) continue;
        seen.add(element);
        if (element.disabled) continue;
        if (element.closest("[aria-hidden=true], [inert]")) continue;
        const rect = visibleRect(element, viewW, viewH);
        if (!rect) continue;
        const style = getComputedStyle(element);
        if (style.visibility === "hidden" || style.pointerEvents === "none" || Number(style.opacity) === 0) continue;
        if (!onTop(element, rect, root)) continue;
        if (found.length && found[found.length - 1].element.contains(element)) {
          const outer = found[found.length - 1].rect;
          if (Math.abs(outer.left - rect.left) < 4 && Math.abs(outer.top - rect.top) < 4) continue;
        }
        found.push({ element, rect });
      }
      for (const host2 of root.querySelectorAll("*")) {
        if (found.length >= MAX_HINTS) return;
        if (host2.shadowRoot) visit(host2.shadowRoot);
      }
    };
    visit(doc);
    return found;
  }

  // src/userscript/match.ts
  var escape = (text) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  function matchPattern(pattern) {
    if (pattern === "<all_urls>") return /^(https?|file):/;
    const m = /^(\*|https?|file):\/\/(\*|\*\.[^/*]+|[^/*]+)?(\/.*)$/.exec(pattern);
    if (!m) return null;
    const [, scheme, host2 = "", path] = m;
    const schemeRe = scheme === "*" ? "https?" : scheme;
    const hostRe = host2 === "*" ? "[^/]*" : host2.startsWith("*.") ? `(?:[^/]*\\.)?${escape(host2.slice(2))}` : escape(host2);
    const pathRe = path.split("*").map(escape).join(".*");
    return new RegExp(`^${schemeRe}://${hostRe}(?::\\d+)?${pathRe}$`, "i");
  }
  function excluded(url, patterns) {
    const bare = url.split("#")[0];
    return patterns.some((pattern) => matchPattern(pattern)?.test(bare) ?? false);
  }

  // src/userscript/parser.ts
  var EMPTY = { count: "", keys: "", at: 0 };
  var MAX_COUNT = 999;
  function buildKeyMap(entries) {
    const map = /* @__PURE__ */ new Map();
    for (const [keys2, action] of entries) {
      if (keys2.length === 0) throw new Error("empty key sequence");
      if (map.has(keys2)) throw new Error(`"${keys2}" is bound twice`);
      map.set(keys2, action);
    }
    for (const keys2 of map.keys()) {
      for (let end = 1; end < keys2.length; end++) {
        if (map.has(keys2.slice(0, end))) throw new Error(`"${keys2.slice(0, end)}" hides "${keys2}"`);
      }
    }
    return map;
  }
  function isPrefix(map, keys2) {
    for (const bound of map.keys()) if (bound.length > keys2.length && bound.startsWith(keys2)) return true;
    return false;
  }
  function isIdle(state) {
    return state.count === "" && state.keys === "";
  }
  function feed(map, state, key, now, timeout = 1200) {
    if (!isIdle(state) && now - state.at > timeout) state = EMPTY;
    if (state.keys === "" && /^[0-9]$/.test(key) && (key !== "0" || state.count !== "") && !map.has(key)) {
      const count = Math.min(Number(state.count + key), MAX_COUNT);
      return { kind: "pending", state: { count: String(count), keys: "", at: now } };
    }
    const keys2 = state.keys + key;
    const action = map.get(keys2);
    if (action !== void 0) {
      return { kind: "match", state: EMPTY, action, count: state.count === "" ? null : Number(state.count), keys: keys2 };
    }
    if (isPrefix(map, keys2)) return { kind: "pending", state: { count: state.count, keys: keys2, at: now } };
    if (state.keys !== "") return feed(map, EMPTY, key, now, timeout);
    return { kind: "pass", state: EMPTY };
  }
  function pendingText(state) {
    return state.count + state.keys;
  }

  // src/userscript/main.ts
  function start() {
    const keymap = buildKeyMap(BINDINGS.map((b) => [b.keys, b.action]));
    let mode = "normal";
    let parser = EMPTY;
    let hints = null;
    let resetTimer;
    const swallowed = /* @__PURE__ */ new Set();
    const showMode = () => setStatus(mode === "insert" ? "-- INSERT --" : mode === "hints" ? "" : pendingText(parser));
    const resetParser = () => {
      parser = EMPTY;
      clearTimeout(resetTimer);
      showMode();
    };
    const stopHints = () => {
      hints?.view.remove();
      hints = null;
      if (mode === "hints") mode = "normal";
      showMode();
    };
    const host2 = {
      config: CONFIG,
      enterInsert() {
        mode = "insert";
        showMode();
      },
      startHints(newTab) {
        const targets = collectTargets();
        if (targets.length === 0) return flash("Nothing to click here");
        const labels = hintLabels(targets.length, CONFIG.hintAlphabet);
        const view = showHints(targets.map((t) => t.rect), labels, newTab);
        hints = { targets, labels, typed: "", newTab, view };
        view.update("", labels.map((_, i) => i));
        mode = "hints";
        showMode();
      }
    };
    const take = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      swallowed.add(event.code);
    };
    const onKeyDown = (event) => {
      if (!event.isTrusted) return;
      const target = event.composedPath()[0];
      const focused = target instanceof Element ? target : deepActiveElement();
      const decision = route({
        mode,
        token: keyToken(event),
        editable: isEditable(focused) || isEditable(deepActiveElement()),
        ownUi: isOwnUi(event),
        pending: !isIdle(parser),
        helpOpen: helpOpen()
      });
      switch (decision.kind) {
        case "pass":
          return;
        case "blur": {
          const active = deepActiveElement();
          if (active instanceof HTMLElement) active.blur();
          return;
        }
        case "leaveInsert":
          take(event);
          mode = "normal";
          showMode();
          return;
        case "cancelHints":
          take(event);
          stopHints();
          return;
        case "hintKey": {
          take(event);
          if (!hints) return stopHints();
          const step = hintStep(hints.labels, hints.typed, decision.key);
          if (step.kind === "none") return stopHints();
          if (step.kind === "narrow") {
            hints.typed = step.typed;
            hints.view.update(step.typed, step.visible);
            return;
          }
          const { element } = hints.targets[step.index];
          const newTab = hints.newTab;
          stopHints();
          activateHint(element, newTab);
          return;
        }
        case "reset":
          take(event);
          resetParser();
          closeHelp();
          return;
        case "parse": {
          const result = feed(keymap, parser, decision.key, event.timeStamp, CONFIG.sequenceTimeout);
          parser = result.state;
          if (result.kind === "pass") return showMode();
          take(event);
          clearTimeout(resetTimer);
          if (result.kind === "pending") {
            resetTimer = setTimeout(resetParser, CONFIG.sequenceTimeout);
            return showMode();
          }
          showMode();
          if (result.action !== "help") closeHelp();
          for (const effect of effectsFor(result.action, result.count, { relay: CONFIG.relay }, result.keys)) run(effect, host2);
          return;
        }
      }
    };
    const onKeyUpOrPress = (event) => {
      if (!swallowed.has(event.code)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.type === "keyup") swallowed.delete(event.code);
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keypress", onKeyUpOrPress, true);
    window.addEventListener("keyup", onKeyUpOrPress, true);
    const dropHints = () => hints && stopHints();
    window.addEventListener("scroll", dropHints, { capture: true, passive: true });
    window.addEventListener("resize", dropHints, { passive: true });
    window.addEventListener("blur", () => {
      resetParser();
      dropHints();
    });
  }
  if (window === window.top && !excluded(location.href, CONFIG.exclude)) start();
})();

import { test } from "node:test";
import assert from "node:assert/strict";
import { effectsFor, route, type KeyContext } from "../src/userscript/dispatch.ts";
import { isEditable, keyToken, type ElementLike } from "../src/userscript/keys.ts";
import { BINDINGS } from "../src/userscript/bindings.ts";
import { isRelayed } from "../src/shared/protocol.ts";

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; isComposing: boolean }> = {}) =>
  keyToken({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mods });

const ctx = (over: Partial<KeyContext>): KeyContext => ({
  mode: "normal",
  token: "j",
  editable: false,
  ownUi: false,
  pending: false,
  helpOpen: false,
  ...over,
});

const el = (tagName: string, attrs: Record<string, string> = {}, extra: Partial<ElementLike> = {}): ElementLike => ({
  tagName,
  getAttribute: (name) => attrs[name] ?? null,
  ...extra,
});

test("keyToken: plain characters, shifted characters and Esc", () => {
  assert.equal(key("j"), "j");
  assert.equal(key("G"), "G");
  assert.equal(key("?"), "?");
  assert.equal(key("$"), "$");
  assert.equal(key("Escape"), "<Esc>");
});

test("keyToken: anything held with Cmd, Ctrl or Option belongs to the page or Ardia", () => {
  assert.equal(key("j", { metaKey: true }), null);
  assert.equal(key("t", { ctrlKey: true }), null);
  assert.equal(key("∆", { altKey: true }), null);
  assert.equal(key("Escape", { metaKey: true }), null);
});

test("keyToken: IME composition, space and named keys pass", () => {
  assert.equal(key("k", { isComposing: true }), null);
  assert.equal(key(" "), null);
  assert.equal(key("ArrowDown"), null);
  assert.equal(key("Tab"), null);
  assert.equal(key("Dead"), null);
});

test("isEditable: text fields, textareas, selects, contenteditable and ARIA text boxes", () => {
  assert.equal(isEditable(el("INPUT")), true);
  assert.equal(isEditable(el("input", {}, { type: "search" })), true);
  assert.equal(isEditable(el("input", {}, { type: "password" })), true);
  assert.equal(isEditable(el("TEXTAREA")), true);
  assert.equal(isEditable(el("SELECT")), true);
  assert.equal(isEditable(el("DIV", {}, { isContentEditable: true })), true);
  assert.equal(isEditable(el("DIV", { role: "textbox" })), true);
  assert.equal(isEditable(el("DIV", { role: "Combobox" })), true);
});

test("isEditable: buttons, checkboxes and plain elements aren't", () => {
  assert.equal(isEditable(el("input", {}, { type: "checkbox" })), false);
  assert.equal(isEditable(el("input", {}, { type: "submit" })), false);
  assert.equal(isEditable(el("BUTTON")), false);
  assert.equal(isEditable(el("A")), false);
  assert.equal(isEditable(el("BODY")), false);
  assert.equal(isEditable(null), false);
});

test("route: never takes a key typed into a text field", () => {
  for (const token of ["j", "f", "x", "/", "?", "G", "5"]) {
    assert.deepEqual(route(ctx({ token, editable: true })), { kind: "pass" }, token);
  }
});

test("route: Esc in a text field blurs it", () => {
  assert.deepEqual(route(ctx({ token: "<Esc>", editable: true })), { kind: "blur" });
});

test("route: modifier keys (token null) always pass", () => {
  assert.deepEqual(route(ctx({ token: null })), { kind: "pass" });
  assert.deepEqual(route(ctx({ token: null, editable: true })), { kind: "pass" });
  assert.deepEqual(route(ctx({ token: null, mode: "insert" })), { kind: "pass" });
});

test("route: insert mode passes everything but Esc", () => {
  assert.deepEqual(route(ctx({ mode: "insert", token: "j" })), { kind: "pass" });
  assert.deepEqual(route(ctx({ mode: "insert", token: "<Esc>" })), { kind: "leaveInsert" });
});

test("route: hint mode takes letters and Backspace; Esc and modifiers cancel", () => {
  assert.deepEqual(route(ctx({ mode: "hints", token: "a" })), { kind: "hintKey", key: "a" });
  assert.deepEqual(route(ctx({ mode: "hints", token: "<BS>" })), { kind: "hintKey", key: "<BS>" });
  assert.deepEqual(route(ctx({ mode: "hints", token: "<Esc>" })), { kind: "cancelHints" });
  assert.deepEqual(route(ctx({ mode: "hints", token: null })), { kind: "cancelHints" });
});

test("route: Esc in normal mode only takes the key when there's something to clear", () => {
  assert.deepEqual(route(ctx({ token: "<Esc>" })), { kind: "pass" });
  assert.deepEqual(route(ctx({ token: "<Esc>", pending: true })), { kind: "reset" });
  assert.deepEqual(route(ctx({ token: "<Esc>", helpOpen: true })), { kind: "reset" });
});

test("route: ardia-vim's own find bar is left alone", () => {
  assert.deepEqual(route(ctx({ token: "j", ownUi: true })), { kind: "pass" });
});

test("route: other keys go to the parser", () => {
  assert.deepEqual(route(ctx({ token: "j" })), { kind: "parse", key: "j" });
  assert.deepEqual(route(ctx({ token: "<CR>" })), { kind: "pass" });
});

const on = { relay: true };
const off = { relay: false };

test("effects: scrolling repeats by count", () => {
  assert.deepEqual(effectsFor("scrollDown", null, on), [{ type: "scrollBy", axis: "y", amount: 1, unit: "step" }]);
  assert.deepEqual(effectsFor("scrollUp", 5, on), [{ type: "scrollBy", axis: "y", amount: -5, unit: "step" }]);
  assert.deepEqual(effectsFor("halfPageDown", 2, on), [{ type: "scrollBy", axis: "y", amount: 2, unit: "halfPage" }]);
  assert.deepEqual(effectsFor("scrollLeft", null, on), [{ type: "scrollBy", axis: "x", amount: -1, unit: "step" }]);
  assert.deepEqual(effectsFor("scrollDown", 500, on), [{ type: "scrollBy", axis: "y", amount: 20, unit: "step" }]);
});

test("effects: back and forward stay in the page", () => {
  assert.deepEqual(effectsFor("back", null, off), [{ type: "history", delta: -1 }]);
  assert.deepEqual(effectsFor("forward", 3, off), [{ type: "history", delta: 3 }]);
});

test("effects: tab keys are relayed to Ardia, with the count as repeats", () => {
  assert.deepEqual(effectsFor("nextTab", null, on, "K"), [{ type: "relay", relayed: { command: "nextTab" }, label: "next tab" }]);
  assert.deepEqual(effectsFor("nextTab", 3, on, "K"), [{ type: "relay", relayed: { command: "nextTab", times: 3 }, label: "next tab" }]);
  assert.deepEqual(effectsFor("previousTab", 2, on, "gT"), [{ type: "relay", relayed: { command: "previousTab", times: 2 }, label: "previous tab" }]);
});

test("effects: {count}gt selects that tab, as in Vim", () => {
  assert.deepEqual(effectsFor("nextTab", 3, on, "gt"), [{ type: "relay", relayed: { command: "selectTab", arg: "3" }, label: "tab 3" }]);
  assert.equal(effectsFor("nextTab", 12, on, "gt")[0].type, "message");
});

test("effects: closing tabs ignores the count", () => {
  assert.deepEqual(effectsFor("closeTab", 5, on), [{ type: "relay", relayed: { command: "closeTab" }, label: "close tab" }]);
});

test("effects: without the plugin, browser keys explain themselves and find stays in the page", () => {
  assert.deepEqual(effectsFor("closeTab", null, off), [{ type: "message", text: "close tab needs the ardia-vim plugin" }]);
  assert.deepEqual(effectsFor("find", null, off), [{ type: "pageFind" }]);
  assert.deepEqual(effectsFor("findPrevious", null, off), [{ type: "pageFindAgain", backwards: true }]);
  assert.deepEqual(effectsFor("find", null, on), [{ type: "relay", relayed: { command: "findInPage" }, label: "find" }]);
});

test("effects: every binding does something, and every relayed command is one the plugin accepts", () => {
  for (const binding of BINDINGS) {
    for (const options of [on, off]) {
      for (const count of [null, 1, 3]) {
        const effects = effectsFor(binding.action, count, options, binding.keys);
        assert.ok(effects.length > 0, binding.keys);
        for (const effect of effects) {
          if (effect.type === "relay") assert.ok(isRelayed(effect.relayed.command, effect.relayed.arg), `${binding.keys} -> ${effect.relayed.command}`);
        }
      }
    }
  }
});

test("effects: bindings marked as page-only never need the plugin", () => {
  for (const binding of BINDINGS.filter((b) => b.where === "page")) {
    for (const effect of effectsFor(binding.action, null, off, binding.keys)) assert.notEqual(effect.type, "message", binding.keys);
  }
});

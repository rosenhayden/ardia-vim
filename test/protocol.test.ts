import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeMarker, encodeMarker, markerUrl } from "../src/shared/protocol.ts";

test("markers round-trip", () => {
  for (const relayed of [{ command: "nextTab" }, { command: "selectTab", arg: "3" }, { command: "previousTab", times: 4 }]) {
    assert.deepEqual(decodeMarker(`https://example.com/a#${encodeMarker(relayed)}`), relayed);
  }
});

test("markerUrl replaces the fragment and keeps the rest", () => {
  assert.equal(markerUrl("https://example.com/a?b=1", { command: "closeTab" }), "https://example.com/a?b=1#ardia-vim:closeTab");
  assert.equal(markerUrl("https://example.com/a?b=1#section", { command: "newTab" }), "https://example.com/a?b=1#ardia-vim:newTab");
  assert.equal(markerUrl("https://example.com/#", { command: "selectTab", arg: "8" }), "https://example.com/#ardia-vim:selectTab:8");
});

test("encodeMarker refuses commands the plugin wouldn't run", () => {
  assert.throws(() => encodeMarker({ command: "closeAllTabs" }));
  assert.throws(() => encodeMarker({ command: "selectTab", arg: "9" }));
  assert.throws(() => encodeMarker({ command: "selectTab" }));
  assert.throws(() => encodeMarker({ command: "nextTab", arg: "1" }));
  assert.throws(() => encodeMarker({ command: "nextTab", times: 21 }));
});

test("decodeMarker ignores ordinary URLs and anything not exactly a marker", () => {
  for (const url of [
    "https://example.com/",
    "https://example.com/#top",
    "https://example.com/#ardia-vim",
    "https://example.com/#ardia-vim:",
    "https://example.com/#ardia-vim:closeAllTabs",
    "https://example.com/#ardia-vim:openSettings",
    "https://example.com/#ardia-vim:selectTab:0",
    "https://example.com/#ardia-vim:selectTab",
    "https://example.com/#ardia-vim:nextTab:x",
    "https://example.com/#ardia-vim:nextTab*0",
    "https://example.com/#ardia-vim:nextTab*21",
    "https://example.com/#ardia-vim:nextTab*99",
    "https://example.com/#xardia-vim:nextTab",
    "https://example.com/#ardia-vim:nextTab:extra:more",
    "https://example.com/#ardia-vim:toString",
    "https://example.com/#ardia-vim:__proto__",
  ]) {
    assert.equal(decodeMarker(url), null, url);
  }
});

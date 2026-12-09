import { test } from "node:test";
import assert from "node:assert/strict";
import { excluded, matchPattern } from "../src/userscript/match.ts";
import { isDarkBackground, luminance, parseColor } from "../src/userscript/theme.ts";
import { CONFIG } from "../src/userscript/config.ts";

test("match patterns", () => {
  assert.ok(matchPattern("https://mail.google.com/*")!.test("https://mail.google.com/mail/u/0/"));
  assert.ok(!matchPattern("https://mail.google.com/*")!.test("https://google.com/"));
  assert.ok(matchPattern("https://*.example.com/*")!.test("https://a.b.example.com/x"));
  assert.ok(matchPattern("https://*.example.com/*")!.test("https://example.com/"));
  assert.ok(!matchPattern("https://*.example.com/*")!.test("https://badexample.com/"));
  assert.ok(matchPattern("*://*/*")!.test("http://localhost:3000/a"));
  assert.ok(!matchPattern("*://*/*")!.test("file:///tmp/x.html"));
  assert.equal(matchPattern("not a pattern"), null);
});

test("the exclude list ignores fragments and covers the defaults", () => {
  assert.ok(excluded("https://mail.google.com/mail/#inbox", CONFIG.exclude));
  assert.ok(!excluded("https://developer.mozilla.org/en-US/docs/Web#x", CONFIG.exclude));
});

test("colors", () => {
  assert.deepEqual(parseColor("rgb(255, 255, 255)"), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseColor("rgba(0, 0, 0, 0)"), { r: 0, g: 0, b: 0, a: 0 });
  assert.deepEqual(parseColor("rgb(13 17 23 / 50%)"), { r: 13, g: 17, b: 23, a: 0.5 });
  assert.equal(parseColor("transparent"), null);
  assert.ok(luminance({ r: 255, g: 255, b: 255, a: 1 }) > 0.99);
});

test("dark pages: the first opaque background decides, else the color scheme", () => {
  assert.equal(isDarkBackground(["rgb(13, 17, 23)"], false), true); // GitHub dark
  assert.equal(isDarkBackground(["rgba(0, 0, 0, 0)", "rgb(255, 255, 255)"], true), false);
  assert.equal(isDarkBackground(["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"], true), true);
  assert.equal(isDarkBackground(["rgba(0, 0, 0, 0)"], false), false);
});

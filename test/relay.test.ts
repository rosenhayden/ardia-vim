import { test } from "node:test";
import assert from "node:assert/strict";
import { createRelay, type WindowInfo } from "../src/plugin/relay.ts";

function setup(over: { enabled?: boolean; windows?: WindowInfo[]; fail?: boolean } = {}) {
  const ran: { command: string; options: object }[] = [];
  let clock = 1000;
  const windows: WindowInfo[] = over.windows ?? [
    { id: "w-1", focused: true, tabs: [{ id: "tab-a", active: true }, { id: "tab-b", active: false }] },
    { id: "w-2", focused: false, tabs: [{ id: "tab-c", active: true }] },
  ];
  const relay = createRelay({
    enabled: () => over.enabled ?? true,
    windows: async () => windows,
    run: async (command, options) => {
      if (over.fail) throw new Error("refused");
      ran.push({ command, options });
    },
    now: () => clock,
  });
  return { relay, ran, tick: (ms: number) => (clock += ms) };
}

const nav = (url: string, over: object = {}) => ({ tabId: "tab-a", windowId: "w-1", url, sameDocument: true, ...over });

test("runs the command a marker carries, in the tab's window", async () => {
  const { relay, ran } = setup();
  const outcome = await relay.handle(nav("https://example.com/#ardia-vim:nextTab"));
  assert.deepEqual(outcome, { ran: { command: "nextTab" }, windowId: "w-1" });
  assert.deepEqual(ran, [{ command: "nextTab", options: { windowId: "w-1" } }]);
});

test("passes the arg and repeats", async () => {
  const { relay, ran } = setup();
  await relay.handle(nav("https://example.com/#ardia-vim:selectTab:4"));
  await relay.handle(nav("https://example.com/#ardia-vim:previousTab*3"));
  assert.deepEqual(ran.map((r) => [r.command, r.options]), [
    ["selectTab", { arg: "4", windowId: "w-1" }],
    ["previousTab", { windowId: "w-1" }],
    ["previousTab", { windowId: "w-1" }],
    ["previousTab", { windowId: "w-1" }],
  ]);
});

test("ignores ordinary navigations, including the restore right after a marker", async () => {
  const { relay, ran } = setup();
  assert.deepEqual(await relay.handle(nav("https://example.com/")), { ignored: "not a marker" });
  assert.deepEqual(await relay.handle(nav("https://example.com/#ardia-vim:nextTab", { sameDocument: false })), { ignored: "not a marker" });
  assert.deepEqual(await relay.handle({ url: 42 }), { ignored: "not a marker" });
  assert.equal(ran.length, 0);
});

test("only the active tab of the focused window can ask", async () => {
  const { relay, ran } = setup();
  assert.deepEqual(await relay.handle(nav("https://e.com/#ardia-vim:closeTab", { tabId: "tab-b" })), { ignored: "not the active tab" });
  assert.deepEqual(await relay.handle(nav("https://e.com/#ardia-vim:closeTab", { tabId: "tab-c", windowId: "w-2" })), { ignored: "not the active tab" });
  assert.deepEqual(await relay.handle(nav("https://e.com/#ardia-vim:closeTab", { windowId: "w-9" })), { ignored: "not the active tab" });
  assert.equal(ran.length, 0);
});

test("while no window is focused (switching apps), the active tab still counts", async () => {
  const { relay, ran } = setup({ windows: [{ id: "w-1", focused: false, tabs: [{ id: "tab-a", active: true }] }] });
  await relay.handle(nav("https://e.com/#ardia-vim:newTab"));
  assert.equal(ran.length, 1);
});

test("the settings switch turns it off", async () => {
  const { relay, ran } = setup({ enabled: false });
  assert.deepEqual(await relay.handle(nav("https://e.com/#ardia-vim:newTab")), { ignored: "disabled" });
  assert.equal(ran.length, 0);
});

test("a page flooding markers is cut off", async () => {
  const { relay, ran, tick } = setup();
  const outcomes = [];
  for (let i = 0; i < 40; i++) outcomes.push(await relay.handle(nav("https://e.com/#ardia-vim:zoomIn")));
  assert.equal(ran.length, 30);
  assert.deepEqual(outcomes.at(-1), { ignored: "too fast" });
  tick(1500);
  await relay.handle(nav("https://e.com/#ardia-vim:zoomOut"));
  assert.equal(ran.at(-1)?.command, "zoomOut");
});

test("events run one at a time, in order", async () => {
  const { relay, ran } = setup();
  await Promise.all([
    relay.handle(nav("https://e.com/#ardia-vim:nextTab")),
    relay.handle(nav("https://e.com/#ardia-vim:zoomIn")),
    relay.handle(nav("https://e.com/#ardia-vim:newTab")),
  ]);
  assert.deepEqual(ran.map((r) => r.command), ["nextTab", "zoomIn", "newTab"]);
});

test("a refused command is reported, not thrown", async () => {
  const { relay } = setup({ fail: true });
  assert.deepEqual(await relay.handle(nav("https://e.com/#ardia-vim:nextTab")), { ignored: "run failed", detail: "refused" });
});

test("replays events Ardia really sent while K, 3gt, 4J, x and ww were typed on a page", async () => {
  const { readFileSync } = await import("node:fs");
  const lines = readFileSync(new URL("./fixtures/tab-navigated.jsonl", import.meta.url), "utf8").trim().split("\n");
  const events = lines.map((line) => JSON.parse(line).data);
  const { tabId, windowId } = events[0];
  const ran: string[] = [];
  const relay = createRelay({
    enabled: () => true,
    windows: async () => [{ id: windowId, focused: true, tabs: [{ id: tabId, active: true }] }],
    run: async (command, options) => void ran.push(options.arg ? `${command}:${options.arg}` : command),
    now: () => 0,
  });
  for (const event of events) await relay.handle(event);
  assert.deepEqual(ran, ["nextTab", "selectTab:3", "previousTab", "previousTab", "previousTab", "previousTab", "closeTab", "focusNextPane"]);
});

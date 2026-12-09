// Loads the committed plugin build (plugin/ardia-vim/dist/index.js) against a fake Ardia host that speaks
// the plugin SDK's line protocol, and checks a real tab.navigated event ends in a `run` request.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type Line = { id?: number; method?: string; params?: Record<string, unknown> };

test("the built plugin handshakes, subscribes to tab.navigated and runs relayed commands", async () => {
  const sent: Line[] = [];
  let deliver: (line: string) => void = () => {};
  const windowId = "w-1";
  const tabId = "tab-1";
  const host = {
    send(line: string) {
      const message = JSON.parse(line) as Line;
      sent.push(message);
      const reply = (result: unknown) => queueMicrotask(() => deliver(JSON.stringify({ id: message.id, result })));
      if (message.method === "hello") reply({ app: "Ardia", version: "0.2.50", protocol: 2, plugin: "ardia-vim", values: { enabled: true } });
      else if (message.method === "windows") reply([{ id: windowId, kind: "normal", focused: true, profile: "p", profileName: "P", tabs: [{ id: tabId, url: "", title: "", profile: "p", active: true, pinned: false, group: null }] }]);
      else if (message.id !== undefined) reply({ ok: true });
    },
    onLine(listener: (line: string) => void) {
      deliver = listener;
    },
  };
  (globalThis as { __ardiaBridge?: unknown }).__ardiaBridge = host;
  new Function(readFileSync(new URL("../plugin/ardia-vim/dist/index.js", import.meta.url), "utf8"))();
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  await settle();

  const ready = sent.find((m) => m.method === "ready");
  assert.ok(ready, "sent ready");
  assert.deepEqual((ready.params as { events: string[] }).events, ["tab.navigated"]);

  const event = (url: string) =>
    deliver(JSON.stringify({ event: "tab.navigated", time: 1, data: { windowId, tabId, url, title: "", sameDocument: true } }));
  event("https://example.com/docs#ardia-vim:selectTab:3");
  event("https://example.com/docs"); // the restore
  event("https://example.com/docs#ardia-vim:closeAllTabs"); // not allowed
  await settle();

  const runs = sent.filter((m) => m.method === "run").map((m) => m.params);
  assert.deepEqual(runs, [{ command: "selectTab", arg: "3", window: windowId }]);
});

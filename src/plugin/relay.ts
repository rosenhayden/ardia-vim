// The plugin side of the relay: watch tab.navigated for marker URLs and run the command they carry.
// Dependencies are passed in so tests can drive it without Ardia.

import { decodeMarker, MAX_TIMES, type Relayed } from "../shared/protocol.ts";

export type Navigated = { tabId?: unknown; windowId?: unknown; url?: unknown; sameDocument?: unknown };
export type WindowInfo = { id: string; focused: boolean; tabs: { id: string; active: boolean }[] };

export type RelayDeps = {
  enabled(): boolean;
  windows(): Promise<WindowInfo[]>;
  run(command: string, options: { arg?: string; windowId?: string }): Promise<unknown>;
  now(): number;
  log?(message: string): void;
};

export type Outcome =
  | { ran: Relayed; windowId: string }
  | { ignored: "not a marker" | "disabled" | "not the active tab" | "too fast" | "run failed"; detail?: string };

const BURST_WINDOW_MS = 1000;
const BURST_LIMIT = 30;

export function createRelay(deps: RelayDeps) {
  let recent: number[] = [];
  let queue: Promise<unknown> = Promise.resolve();

  async function handleNow(event: Navigated): Promise<Outcome> {
    if (event.sameDocument !== true || typeof event.url !== "string") return { ignored: "not a marker" };
    if (typeof event.tabId !== "string" || typeof event.windowId !== "string") return { ignored: "not a marker" };
    const relayed = decodeMarker(event.url);
    if (!relayed) return { ignored: "not a marker" };
    if (!deps.enabled()) return { ignored: "disabled" };

    const now = deps.now();
    recent = recent.filter((at) => now - at < BURST_WINDOW_MS);
    if (recent.length >= BURST_LIMIT) return { ignored: "too fast" };
    recent.push(now);

    // Only the tab you're looking at can ask: the active tab of its window, and that window focused
    // (or no window focused at all, which happens for a moment while switching apps).
    const windows = await deps.windows();
    const own = windows.find((w) => w.id === event.windowId);
    const active = own?.tabs.some((t) => t.id === event.tabId && t.active) ?? false;
    const focusOk = own !== undefined && (own.focused || !windows.some((w) => w.focused));
    if (!active || !focusOk) return { ignored: "not the active tab" };

    const times = Math.min(relayed.times ?? 1, MAX_TIMES);
    try {
      for (let i = 0; i < times; i++) {
        await deps.run(relayed.command, relayed.arg === undefined ? { windowId: event.windowId } : { arg: relayed.arg, windowId: event.windowId });
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      deps.log?.(`ardia-vim: ${relayed.command} failed: ${detail}`);
      return { ignored: "run failed", detail };
    }
    return { ran: relayed, windowId: event.windowId };
  }

  // Events are handled one at a time, in order, so "K K" can't race itself.
  function handle(event: Navigated): Promise<Outcome> {
    const next = queue.then(() => handleNow(event));
    queue = next.catch(() => undefined);
    return next;
  }

  return { handle };
}

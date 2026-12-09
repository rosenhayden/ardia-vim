// Turns a stream of keys into actions: count prefixes (5j), multi-key sequences (gg, yy, gt) and a
// timeout that drops a half-typed sequence. Pure: the caller passes the clock in.

export type KeyMap<A> = ReadonlyMap<string, A>; // "gg" -> action

export type ParserState = {
  count: string; // digits typed so far
  keys: string; // the sequence typed so far
  at: number; // when the last key came, ms
};

export type Feed<A> =
  | { kind: "pending"; state: ParserState } // consumed; waiting for more keys
  | { kind: "match"; state: ParserState; action: A; count: number | null; keys: string } // consumed; run it
  | { kind: "pass"; state: ParserState }; // not ours: let the page have the key

export const EMPTY: ParserState = { count: "", keys: "", at: 0 };
export const MAX_COUNT = 999;

export function buildKeyMap<A>(entries: Iterable<readonly [string, A]>): KeyMap<A> {
  const map = new Map<string, A>();
  for (const [keys, action] of entries) {
    if (keys.length === 0) throw new Error("empty key sequence");
    if (map.has(keys)) throw new Error(`"${keys}" is bound twice`);
    map.set(keys, action);
  }
  // A sequence that's also the start of a longer one could never run without a pause, so refuse it.
  for (const keys of map.keys()) {
    for (let end = 1; end < keys.length; end++) {
      if (map.has(keys.slice(0, end))) throw new Error(`"${keys.slice(0, end)}" hides "${keys}"`);
    }
  }
  return map;
}

function isPrefix<A>(map: KeyMap<A>, keys: string): boolean {
  for (const bound of map.keys()) if (bound.length > keys.length && bound.startsWith(keys)) return true;
  return false;
}

export function isIdle(state: ParserState): boolean {
  return state.count === "" && state.keys === "";
}

// Feed one key (a single character) at time `now`. A sequence older than `timeout` ms is dropped first.
export function feed<A>(map: KeyMap<A>, state: ParserState, key: string, now: number, timeout = 1200): Feed<A> {
  if (!isIdle(state) && now - state.at > timeout) state = EMPTY;

  if (state.keys === "" && /^[0-9]$/.test(key) && (key !== "0" || state.count !== "") && !map.has(key)) {
    const count = Math.min(Number(state.count + key), MAX_COUNT);
    return { kind: "pending", state: { count: String(count), keys: "", at: now } };
  }

  const keys = state.keys + key;
  const action = map.get(keys);
  if (action !== undefined) {
    return { kind: "match", state: EMPTY, action, count: state.count === "" ? null : Number(state.count), keys };
  }
  if (isPrefix(map, keys)) return { kind: "pending", state: { count: state.count, keys, at: now } };

  // A dead end in the middle of a sequence ("gj") drops the sequence and reads the key afresh.
  if (state.keys !== "") return feed(map, EMPTY, key, now, timeout);
  return { kind: "pass", state: EMPTY };
}

// What's typed so far, for the status display.
export function pendingText(state: ParserState): string {
  return state.count + state.keys;
}

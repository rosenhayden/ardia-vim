import { test } from "node:test";
import assert from "node:assert/strict";
import { BINDINGS, type ActionId } from "../src/userscript/bindings.ts";
import { buildKeyMap, EMPTY, feed, pendingText, type Feed, type ParserState } from "../src/userscript/parser.ts";

const map = buildKeyMap<ActionId>(BINDINGS.map((b) => [b.keys, b.action] as const));

// Feed keys one by one (10 ms apart unless given times) and collect what each did.
function type(keys: string[], times?: number[]): Feed<ActionId>[] {
  let state: ParserState = EMPTY;
  return keys.map((key, i) => {
    const result = feed(map, state, key, times?.[i] ?? (i + 1) * 10, 1000);
    state = result.state;
    return result;
  });
}
const last = (results: Feed<ActionId>[]) => results[results.length - 1];

test("the default bindings build: no duplicates, no sequence hidden by a shorter one", () => {
  assert.equal(map.size, BINDINGS.length);
});

test("a single key runs straight away", () => {
  assert.deepEqual(last(type(["j"])), { kind: "match", state: EMPTY, action: "scrollDown", count: null, keys: "j" });
  assert.equal((last(type(["G"])) as { action: string }).action, "scrollBottom");
  assert.equal((last(type(["?"])) as { action: string }).action, "help");
});

test("two-key sequences wait for the second key", () => {
  const [first, second] = type(["g", "g"]);
  assert.equal(first.kind, "pending");
  assert.equal(pendingText(first.state), "g");
  assert.equal(second.kind, "match");
  assert.equal((second as { action: string }).action, "scrollTop");
  assert.equal((last(type(["y", "y"])) as { action: string }).action, "copyUrl");
  assert.equal((last(type(["g", "t"])) as { action: string }).action, "nextTab");
  assert.equal((last(type(["g", "T"])) as { action: string }).action, "previousTab");
  assert.equal((last(type(["g", "$"])) as { action: string }).action, "lastTab");
});

test("counts prefix an action", () => {
  const results = type(["5", "j"]);
  assert.equal(results[0].kind, "pending");
  assert.deepEqual(last(results), { kind: "match", state: EMPTY, action: "scrollDown", count: 5, keys: "j" });
  assert.equal((last(type(["1", "2", "j"])) as { count: number }).count, 12);
  assert.equal((last(type(["3", "g", "t"])) as { count: number }).count, 3);
});

test("0 is a count digit only after another digit", () => {
  assert.equal((last(type(["1", "0", "j"])) as { count: number }).count, 10);
  // "0" alone isn't bound, so it's the page's.
  assert.equal(type(["0"])[0].kind, "pass");
  // "g0" still works: inside a sequence 0 is a key.
  assert.equal((last(type(["g", "0"])) as { action: string }).action, "firstTab");
});

test("counts are capped", () => {
  assert.equal((last(type(["9", "9", "9", "9", "j"])) as { count: number }).count, 999);
});

test("keys nobody bound go to the page", () => {
  assert.equal(type(["q"])[0].kind, "pass");
  assert.equal(type(["Q"])[0].kind, "pass");
  assert.equal(type(["<BS>"])[0].kind, "pass");
});

test("a dead end mid-sequence drops it and reads the key afresh", () => {
  assert.equal((last(type(["g", "j"])) as { action: string }).action, "scrollDown");
  assert.equal(last(type(["g", "q"])).kind, "pass");
});

test("a sequence goes stale after the timeout", () => {
  const results = type(["g", "g"], [0, 1500]);
  assert.equal(results[1].kind, "pending"); // the second g starts a new sequence
  assert.equal((last(type(["g", "g"], [0, 900])) as { action: string }).action, "scrollTop");
  assert.equal((last(type(["5", "j"], [0, 2000])) as { count: number | null }).count, null);
});

test("buildKeyMap refuses ambiguous maps", () => {
  assert.throws(() => buildKeyMap([["g", 1], ["gg", 2]]), /hides/);
  assert.throws(() => buildKeyMap([["j", 1], ["j", 2]]), /twice/);
});

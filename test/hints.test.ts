import { test } from "node:test";
import assert from "node:assert/strict";
import { hintLabels, hintStep } from "../src/userscript/hints.ts";

test("labels are unique, the same length and never a prefix of each other", () => {
  for (const n of [1, 5, 14, 15, 100, 196, 197, 600]) {
    const labels = hintLabels(n, "sadfjklewcmpgh");
    assert.equal(labels.length, n);
    assert.equal(new Set(labels).size, n);
    assert.equal(new Set(labels.map((l) => l.length)).size, 1);
  }
  assert.equal(hintLabels(14, "sadfjklewcmpgh")[0].length, 1);
  assert.equal(hintLabels(15, "sadfjklewcmpgh")[0].length, 2);
  assert.equal(hintLabels(197, "sadfjklewcmpgh")[0].length, 3);
  assert.deepEqual(hintLabels(0, "ab"), []);
});

test("neighbouring labels start with different keys", () => {
  const labels = hintLabels(30, "sadf");
  assert.notEqual(labels[0][0], labels[1][0]);
  assert.notEqual(labels[1][0], labels[2][0]);
});

test("typing narrows, then picks; Backspace widens; a miss ends it", () => {
  const labels = ["sa", "aa", "ss", "as"];
  assert.deepEqual(hintStep(labels, "", "s"), { kind: "narrow", typed: "s", visible: [0, 2] });
  assert.deepEqual(hintStep(labels, "s", "S"), { kind: "pick", index: 2 });
  assert.deepEqual(hintStep(labels, "s", "<BS>"), { kind: "narrow", typed: "", visible: [0, 1, 2, 3] });
  assert.deepEqual(hintStep(labels, "", "q"), { kind: "none" });
  assert.deepEqual(hintStep(["s", "a"], "", "a"), { kind: "pick", index: 1 });
});

test("the alphabet needs two distinct keys", () => {
  assert.throws(() => hintLabels(3, "aaa"));
});

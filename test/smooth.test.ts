import { test } from "node:test";
import assert from "node:assert/strict";
import { approach, clamp, SmoothScroller, type Clock, type ScrollPort } from "../src/userscript/smooth.ts";

// A fake page: integer scroll positions like a real scroller, a fixed height, and a frame clock.
function fakePage(max = 100_000, start = 0) {
  let top = start;
  const writes: number[] = [];
  const port: ScrollPort = {
    get: () => top,
    set: (p) => {
      top = Math.round(clamp(p, max));
      writes.push(top);
    },
    max: () => max,
  };
  let now = 0;
  let queued: (() => void) | null = null;
  const clock: Clock = {
    now: () => now,
    frame: (cb) => {
      queued = cb;
    },
  };
  const advance = (ms: number, frameMs = 1000 / 60) => {
    const end = now + ms;
    while (now + frameMs <= end + 1e-9) {
      now += frameMs;
      const cb = queued;
      queued = null;
      cb?.();
    }
    now = end;
  };
  return {
    port,
    clock,
    advance,
    writes,
    top: () => top,
    scrollByUser: (d: number) => (top += d),
    idle: () => queued === null,
  };
}

const settle = (target: number, dt: number, easing = 40, from = 0) => {
  let m = { position: from, velocity: 0 };
  const seen: number[] = [];
  for (let i = 0; i < 1000 && !(m.position === target && m.velocity === 0); i++) {
    m = approach(m, target, dt, easing);
    seen.push(m.position);
  }
  return seen;
};

test("approach glides to the target, starting and ending gently, and lands exactly", () => {
  const seen = settle(70, 1000 / 60);
  assert.equal(seen.at(-1), 70);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i]! >= seen[i - 1]!, "never moves backward");
  assert.ok(seen.every((v) => v <= 70), "never overshoots");
  const steps = seen.map((v, i) => v - (i ? seen[i - 1]! : 0));
  const peak = steps.indexOf(Math.max(...steps));
  assert.ok(peak > 0 && peak < steps.length - 1, "speeds up, then slows down");
  assert.ok(seen.length * (1000 / 60) < 400, `settles quickly (${seen.length} frames)`);
});

test("approach is frame-rate independent", () => {
  let at60 = { position: 0, velocity: 0 };
  let at120 = { position: 0, velocity: 0 };
  for (let i = 0; i < 6; i++) at60 = approach(at60, 1000, 1000 / 60, 40);
  for (let i = 0; i < 12; i++) at120 = approach(at120, 1000, 1000 / 120, 40);
  assert.ok(Math.abs(at60.position - at120.position) < 1e-6, `${at60.position} vs ${at120.position}`);
});

test("approach caps a long frame so a stalled tab doesn't leap", () => {
  const m = { position: 0, velocity: 0 };
  assert.deepEqual(approach(m, 1000, 5000, 40), approach(m, 1000, 50, 40));
});

test("a single tap glides 70px over several frames and stops", () => {
  const page = fakePage();
  const s = new SmoothScroller(page.clock, { easing: 40 });
  s.by("y", page.port, 70);
  page.advance(1000);
  assert.equal(page.top(), 70);
  assert.ok(page.writes.length >= 8, `took ${page.writes.length} frames`);
  assert.ok(page.idle() && !s.active, "animation loop stopped");
});

test("holding j scrolls at a steady speed with no stalls, then eases out on release", () => {
  const page = fakePage();
  const s = new SmoothScroller(page.clock, { easing: 40 });
  // macOS key repeat: a press every ~33 ms for one second
  for (let t = 0; t < 1000; t += 33) {
    s.by("y", page.port, 70);
    page.advance(33);
  }
  const held = page.writes.slice(10); // after the initial ramp-up
  const steps = held.slice(1).map((v, i) => v - held[i]!);
  assert.ok(steps.every((d) => d > 0), "moves every frame while held");
  const avg = steps.reduce((a, b) => a + b, 0) / steps.length;
  assert.ok(steps.every((d) => Math.abs(d - avg) < avg * 0.1), `steady per-frame steps: ${steps.join(",")}`);
  page.advance(1000);
  assert.equal(page.top(), 70 * Math.ceil(1000 / 33));
});

test("j then k before the glide finishes cancels out", () => {
  const page = fakePage();
  const s = new SmoothScroller(page.clock, { easing: 40 });
  s.by("y", page.port, 70);
  page.advance(30);
  s.by("y", page.port, -70);
  page.advance(1000);
  assert.equal(page.top(), 0);
});

test("targets clamp to the page, so G lands on the bottom and k at the top does nothing", () => {
  const page = fakePage(5000);
  const s = new SmoothScroller(page.clock, { easing: 40 });
  s.by("y", page.port, -70);
  page.advance(200);
  assert.equal(page.top(), 0);
  assert.ok(page.idle());
  s.to("y", page.port, 5000);
  page.advance(2000);
  assert.equal(page.top(), 5000);
});

test("wheel or trackpad scrolling mid-glide wins, and the next press starts from there", () => {
  const page = fakePage();
  const s = new SmoothScroller(page.clock, { easing: 40 });
  s.by("y", page.port, 700);
  page.advance(50);
  page.scrollByUser(3000);
  const userAt = page.top();
  page.advance(500);
  assert.equal(page.top(), userAt, "stopped fighting the user");
  s.by("y", page.port, 70);
  page.advance(1000);
  assert.equal(page.top(), userAt + 70);
});

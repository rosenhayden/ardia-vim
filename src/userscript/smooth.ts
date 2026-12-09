// Smooth scrolling for j/k/h/l, d/u and gg/G.
//
// The browser's own `behavior: "smooth"` restarts its animation on every call, so a held key (which
// repeats every ~30 ms) stutters, and instant jumps look jagged. Instead each scroller keeps a target
// that key presses add to, and every animation frame moves the real position a fixed fraction of the
// way there. A held key keeps the target ahead, so the page glides at a steady speed; letting go eases
// out. Reversing direction mid-glide just moves the target back.

export type Axis = "x" | "y";

// What the animator needs from a scroller; the DOM adapter is at the bottom, tests use fakes.
export type ScrollPort = {
  get(): number;
  set(position: number): void;
  max(): number;
};

export type SmoothOptions = {
  // The spring's time constant, in ms. A single j takes about 6.6x this to settle; lower is snappier,
  // higher is floatier.
  easing: number;
};

const SNAP = 0.5; // px: closer than this to the target (and nearly still), land on it and stop
const SNAP_SPEED = 20; // px/s
const MAX_FRAME = 50; // ms: a hidden tab or a long task shouldn't turn into one giant leap
const DRIFT = 2; // px: moved by someone else (wheel, trackpad, the page) since our last frame

export function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), Math.max(max, 0));
}

export type Motion = { position: number; velocity: number }; // px, px/ms

// One frame of a critically damped spring pulling `motion` toward `target`, solved exactly, so it's
// frame-rate independent. It starts and ends gently, never overshoots a target it's chasing from
// rest or at a steady speed, and smooths a held key's repeated steps into one steady glide.
export function approach(motion: Motion, target: number, dtMs: number, easing: number): Motion {
  const dt = Math.min(Math.max(dtMs, 0), MAX_FRAME);
  const w = 1 / Math.max(easing, 1);
  const a = motion.position - target;
  const b = motion.velocity + w * a;
  const decay = Math.exp(-w * dt);
  const position = target + (a + b * dt) * decay;
  const velocity = (b - w * (a + b * dt)) * decay;
  if (Math.abs(position - target) <= SNAP && Math.abs(velocity) * 1000 <= SNAP_SPEED) return { position: target, velocity: 0 };
  return { position, velocity };
}

type Glide = {
  port: ScrollPort;
  motion: Motion; // our own float position; scrollTop can round
  target: number;
  written: number; // what the scroller reported right after our last write
};

export type Clock = {
  now(): number;
  frame(callback: () => void): void;
};

export class SmoothScroller {
  #glides = new Map<unknown, Glide>();
  #running = false;
  #last = 0;
  #clock: Clock;
  #options: SmoothOptions;

  constructor(clock: Clock, options: SmoothOptions) {
    this.#clock = clock;
    this.#options = options;
  }

  // `key` identifies the scroller and axis, so presses on the same one add up.
  by(key: unknown, port: ScrollPort, delta: number): void {
    const glide = this.#glide(key, port);
    glide.target = clamp(glide.target + delta, port.max());
    this.#start();
  }

  to(key: unknown, port: ScrollPort, position: number): void {
    const glide = this.#glide(key, port);
    glide.target = clamp(position, port.max());
    this.#start();
  }

  get active(): boolean {
    return this.#glides.size > 0;
  }

  #glide(key: unknown, port: ScrollPort): Glide {
    const existing = this.#glides.get(key);
    if (existing && Math.abs(port.get() - existing.written) <= DRIFT) return existing;
    // New, or the user moved it meanwhile: start from where it really is.
    const here = port.get();
    const glide = { port, motion: { position: here, velocity: 0 }, target: here, written: here };
    this.#glides.set(key, glide);
    return glide;
  }

  #start(): void {
    if (this.#running) return;
    this.#running = true;
    this.#last = this.#clock.now();
    this.#clock.frame(() => this.#tick());
  }

  #tick(): void {
    const now = this.#clock.now();
    const dt = now - this.#last;
    this.#last = now;
    for (const [key, glide] of this.#glides) {
      const actual = glide.port.get();
      if (Math.abs(actual - glide.written) > DRIFT) {
        // The wheel, the trackpad or the page moved it: let go instead of fighting.
        this.#glides.delete(key);
        continue;
      }
      const max = glide.port.max();
      glide.target = clamp(glide.target, max);
      glide.motion = approach(glide.motion, glide.target, dt, this.#options.easing);
      // Belt and braces at the page's ends: stop there rather than pressing past them.
      const edge = clamp(glide.motion.position, max);
      if (edge !== glide.motion.position) glide.motion = { position: edge, velocity: 0 };
      glide.port.set(glide.motion.position);
      glide.written = glide.port.get();
      if (glide.motion.position === glide.target && glide.motion.velocity === 0) this.#glides.delete(key);
    }
    if (this.#glides.size === 0) {
      this.#running = false;
      return;
    }
    this.#clock.frame(() => this.#tick());
  }
}

// --- DOM adapter ---------------------------------------------------------------------------------

function isPage(element: Element): boolean {
  return element === document.scrollingElement || element === document.documentElement;
}

export function domPort(element: Element, axis: Axis): ScrollPort {
  const y = axis === "y";
  return {
    get: () => (y ? element.scrollTop : element.scrollLeft),
    // "instant" overrides a page's CSS `scroll-behavior: smooth`, which would fight the animation.
    set: (position) => element.scrollTo({ [y ? "top" : "left"]: position, behavior: "instant" } as ScrollToOptions),
    max: () => {
      if (isPage(element)) return y ? element.scrollHeight - window.innerHeight : element.scrollWidth - window.innerWidth;
      return y ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth;
    },
  };
}

const keys = new WeakMap<Element, { x: object; y: object }>();

export function glideKey(element: Element, axis: Axis): object {
  let pair = keys.get(element);
  if (!pair) keys.set(element, (pair = { x: {}, y: {} }));
  return pair[axis];
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const domClock: Clock = {
  now: () => performance.now(),
  frame: (callback) => void requestAnimationFrame(callback),
};

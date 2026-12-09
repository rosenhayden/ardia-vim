// Carries out the Effect values dispatch.ts returns. All the DOM work for actions is here.

import { markerUrl, type Relayed } from "../shared/protocol.ts";
import type { Effect } from "./dispatch.ts";
import { isEditable } from "./keys.ts";
import { flash, findAgain, lastFindQuery, openFind, toggleHelp } from "./ui.ts";
import { domClock, domPort, glideKey, prefersReducedMotion, SmoothScroller } from "./smooth.ts";

export type Host = {
  config: { relay: boolean; scrollStep: number; smoothScroll: boolean; scrollEasing: number };
  startHints(newTab: boolean): void;
  enterInsert(): void;
};

// The focused element, looking inside shadow roots.
export function deepActiveElement(doc: Document = document): Element | null {
  let active = doc.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

// --- scrolling -----------------------------------------------------------------------------------

const SCROLLABLE = /^(auto|scroll|overlay)$/;

function canScroll(element: Element, axis: "x" | "y"): boolean {
  const style = getComputedStyle(element);
  const overflow = axis === "y" ? style.overflowY : style.overflowX;
  if (!SCROLLABLE.test(overflow)) return false;
  return axis === "y" ? element.scrollHeight > element.clientHeight + 1 : element.scrollWidth > element.clientWidth + 1;
}

function parentOf(element: Element): Element | null {
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

function scrollerFrom(start: Element | null, axis: "x" | "y", page: Element): Element | null {
  for (let element = start; element; element = parentOf(element)) {
    if (element === page || element === document.body) return null;
    if (canScroll(element, axis)) return element;
  }
  return null;
}

function pageScrolls(page: Element, axis: "x" | "y"): boolean {
  const hidden = (el: Element | null) => !!el && getComputedStyle(el)[axis === "y" ? "overflowY" : "overflowX"] === "hidden";
  if (hidden(document.documentElement) || hidden(document.body)) return false;
  return axis === "y" ? page.scrollHeight > window.innerHeight + 1 : page.scrollWidth > window.innerWidth + 1;
}

// What j and k should move: a scrollable box holding the focus, else the page when it scrolls, else
// the scrollable box in the middle of the window (docs sites and web apps often scroll an inner pane).
function scroller(axis: "x" | "y"): Element {
  const page = document.scrollingElement ?? document.documentElement;
  const active = deepActiveElement();
  if (active && active !== document.body && active !== document.documentElement) {
    const around = scrollerFrom(active, axis, page);
    if (around) return around;
  }
  if (pageScrolls(page, axis)) return page;
  return scrollerFrom(document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2), axis, page) ?? page;
}

let glider: SmoothScroller | null = null;

function smoothScroller(host: Host): SmoothScroller {
  return (glider ??= new SmoothScroller(domClock, { easing: host.config.scrollEasing }));
}

function smoothly(host: Host): boolean {
  return host.config.smoothScroll && !prefersReducedMotion();
}

function viewportOf(element: Element, axis: "x" | "y"): number {
  const isPage = element === document.scrollingElement || element === document.documentElement;
  if (isPage) return axis === "y" ? window.innerHeight : window.innerWidth;
  return axis === "y" ? element.clientHeight : element.clientWidth;
}

// --- links and inputs ------------------------------------------------------------------------------

const TEXT_INPUTS =
  "input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], input[type=password], input[type=number], textarea, [contenteditable=''], [contenteditable=true], [role=textbox], [role=searchbox]";

function visible(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return false;
  const style = getComputedStyle(element);
  return style.visibility !== "hidden" && style.display !== "none";
}

function focusInput(index: number): void {
  const fields = [...document.querySelectorAll<HTMLElement>(TEXT_INPUTS)].filter(
    (el) => visible(el) && !(el as HTMLInputElement).disabled && !(el as HTMLInputElement).readOnly,
  );
  if (fields.length === 0) return flash("No text fields here");
  const field = fields[Math.min(index, fields.length - 1)];
  field.focus();
  field.scrollIntoView({ block: "nearest" });
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    try {
      field.setSelectionRange(field.value.length, field.value.length);
    } catch {
      // email and number inputs have no selection
    }
  }
}

function linkOf(element: HTMLElement): string | null {
  const anchor = element.closest("a[href], area[href]") as HTMLAnchorElement | HTMLAreaElement | null;
  if (!anchor) return null;
  const href = anchor.href;
  return /^https?:|^file:/i.test(href) ? href : null;
}

// Click like a person would: pointer and mouse events first, then click, so menus built on
// pointerdown/mousedown open too.
function press(element: HTMLElement): void {
  const rect = element.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, button: 0 };
  element.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerType: "mouse", isPrimary: true }));
  element.dispatchEvent(new MouseEvent("mousedown", init));
  element.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerType: "mouse", isPrimary: true }));
  element.dispatchEvent(new MouseEvent("mouseup", init));
  element.click();
}

export function activateHint(element: HTMLElement, newTab: boolean): void {
  const href = linkOf(element);
  if (newTab && href) {
    window.open(href, "_blank", "noopener");
    return;
  }
  const tag = element.tagName.toLowerCase();
  if (isEditable(element) && tag !== "select") {
    element.focus();
    return;
  }
  if (tag === "select") {
    element.focus();
    (element as HTMLSelectElement).showPicker?.();
    return;
  }
  element.focus({ preventScroll: true });
  press(element);
}

// --- the relay ---------------------------------------------------------------------------------------

// Swap the fragment for the marker and straight back (see src/shared/protocol.ts). Same task, so
// nothing on the page runs in between.
export function sendToArdia(relayed: Relayed): boolean {
  const href = location.href;
  try {
    const state = history.state;
    history.replaceState(state, "", markerUrl(href, relayed));
    history.replaceState(state, "", href);
    return true;
  } catch {
    if (location.href !== href) {
      try {
        history.replaceState(history.state, "", href);
      } catch {
        // nothing more to do
      }
    }
    return false;
  }
}

// --- the executor --------------------------------------------------------------------------------

export function run(effect: Effect, host: Host): void {
  switch (effect.type) {
    case "scrollBy": {
      const element = scroller(effect.axis);
      const size = effect.unit === "step" ? host.config.scrollStep : viewportOf(element, effect.axis) / 2;
      const delta = effect.amount * size;
      if (!smoothly(host)) {
        element.scrollBy({ [effect.axis === "y" ? "top" : "left"]: delta, behavior: "instant" } as ScrollToOptions);
        return;
      }
      smoothScroller(host).by(glideKey(element, effect.axis), domPort(element, effect.axis), delta);
      return;
    }
    case "scrollTo": {
      const element = scroller("y");
      const port = domPort(element, "y");
      const top = effect.edge === "top" ? 0 : port.max();
      if (!smoothly(host)) {
        element.scrollTo({ top, behavior: "instant" });
        return;
      }
      smoothScroller(host).to(glideKey(element, "y"), port, top);
      return;
    }
    case "history":
      history.go(effect.delta);
      return;
    case "reload":
      location.reload();
      return;
    case "hints":
      host.startHints(effect.newTab);
      return;
    case "copyUrl": {
      const url = location.href;
      navigator.clipboard.writeText(url).then(
        () => flash("Copied the URL"),
        () => {
          if (effect.relayFallback && sendToArdia({ command: "copyUrl" })) flash("Copied the URL");
          else flash("Couldn't copy the URL");
        },
      );
      return;
    }
    case "focusInput":
      focusInput(effect.index);
      return;
    case "pageFind":
      openFind();
      return;
    case "pageFindAgain":
      if (!lastFindQuery()) flash("Nothing to find yet: press /");
      else if (!findAgain(effect.backwards)) flash(`No more matches for “${lastFindQuery()}”`);
      return;
    case "insertMode":
      host.enterInsert();
      return;
    case "help":
      toggleHelp(host.config.relay);
      return;
    case "relay":
      if (!sendToArdia(effect.relayed)) flash(`Couldn't reach Ardia from this page (${effect.label})`);
      return;
    case "message":
      flash(effect.text, 2400);
      return;
  }
}

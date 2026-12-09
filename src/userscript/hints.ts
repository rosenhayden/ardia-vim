// Link hints: which elements get a label, and the labels themselves.

// n labels drawn from `alphabet`, all the same length so none is the start of another. They're
// spread so the first characters vary first, which keeps nearby links from sharing a first key.
export function hintLabels(n: number, alphabet: string): string[] {
  const chars = [...new Set(alphabet.toLowerCase())];
  if (chars.length < 2) throw new Error("the hint alphabet needs at least two characters");
  if (n <= 0) return [];
  let length = 1;
  while (chars.length ** length < n) length++;
  const labels: string[] = [];
  for (let i = 0; i < n; i++) {
    let label = "";
    let rest = i;
    for (let pos = 0; pos < length; pos++) {
      label += chars[rest % chars.length];
      rest = Math.floor(rest / chars.length);
    }
    labels.push(label);
  }
  return labels;
}

export type HintStep =
  | { kind: "narrow"; typed: string; visible: number[] } // indices of labels still in play
  | { kind: "pick"; index: number }
  | { kind: "none" }; // nothing matches: stop

// Apply one key (a character or "<BS>") to the typed prefix.
export function hintStep(labels: readonly string[], typed: string, key: string): HintStep {
  const next = key === "<BS>" ? typed.slice(0, -1) : typed + key.toLowerCase();
  const visible: number[] = [];
  labels.forEach((label, index) => label.startsWith(next) && visible.push(index));
  if (visible.length === 0) return { kind: "none" };
  if (visible.length === 1 && labels[visible[0]] === next) return { kind: "pick", index: visible[0] };
  return { kind: "narrow", typed: next, visible };
}

export const HINTABLE = [
  "a[href]",
  "area[href]",
  "button",
  "summary",
  "select",
  "textarea",
  "input:not([type=hidden])",
  "label[for]",
  "[role=button]",
  "[role=link]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=menuitemcheckbox]",
  "[role=menuitemradio]",
  "[role=option]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=switch]",
  "[role=treeitem]",
  "[contenteditable='']",
  "[contenteditable=true]",
  "[onclick]",
].join(",");

const MAX_HINTS = 600;

export type Target = { element: HTMLElement; rect: DOMRect };

function visibleRect(element: Element, viewW: number, viewH: number): DOMRect | null {
  for (const rect of element.getClientRects()) {
    if (rect.width < 2 || rect.height < 2) continue;
    if (rect.bottom <= 0 || rect.right <= 0 || rect.top >= viewH || rect.left >= viewW) continue;
    return rect;
  }
  return null;
}

// Whether the element is what you'd hit clicking at the rect's middle (or near its top-left corner),
// so links covered by a modal or a sticky header don't get labels.
function onTop(element: Element, rect: DOMRect, root: Document | ShadowRoot): boolean {
  const points: [number, number][] = [
    [rect.left + rect.width / 2, rect.top + rect.height / 2],
    [rect.left + Math.min(4, rect.width / 2), rect.top + Math.min(4, rect.height / 2)],
  ];
  for (const [x, y] of points) {
    const hit = root.elementFromPoint(x, y);
    if (hit && (hit === element || element.contains(hit) || hit.contains(element))) return true;
  }
  return false;
}

// Every clickable element you can see, in the document and in open shadow roots.
export function collectTargets(doc: Document = document): Target[] {
  const viewW = doc.documentElement.clientWidth || window.innerWidth;
  const viewH = doc.documentElement.clientHeight || window.innerHeight;
  const found: Target[] = [];
  const seen = new Set<Element>();

  const visit = (root: Document | ShadowRoot) => {
    for (const element of root.querySelectorAll<HTMLElement>(HINTABLE)) {
      if (found.length >= MAX_HINTS) return;
      if (seen.has(element)) continue;
      seen.add(element);
      if ((element as HTMLButtonElement).disabled) continue;
      if (element.closest("[aria-hidden=true], [inert]")) continue;
      const rect = visibleRect(element, viewW, viewH);
      if (!rect) continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.pointerEvents === "none" || Number(style.opacity) === 0) continue;
      if (!onTop(element, rect, root)) continue;
      // A link wrapping a single button (or the reverse) is one target, not two.
      if (found.length && found[found.length - 1].element.contains(element)) {
        const outer = found[found.length - 1].rect;
        if (Math.abs(outer.left - rect.left) < 4 && Math.abs(outer.top - rect.top) < 4) continue;
      }
      found.push({ element, rect });
    }
    for (const host of root.querySelectorAll("*")) {
      if (found.length >= MAX_HINTS) return;
      if (host.shadowRoot) visit(host.shadowRoot);
    }
  };
  visit(doc);
  return found;
}

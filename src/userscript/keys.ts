// Which keys are ours, and which belong to the page. Pure: works on plain objects shaped like the DOM's.

export type KeyLike = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isComposing?: boolean;
};

export const ESC = "<Esc>";
export const BACKSPACE = "<BS>";
export const ENTER = "<CR>";

// The key as the parser sees it, or null when it must go to the page untouched: any key held with
// Ctrl, Cmd or Option, IME composition, and named keys other than Esc, Backspace and Enter.
// Shift is part of the character ("G", "?", "$"), so it doesn't count as a modifier.
export function keyToken(event: KeyLike): string | null {
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === "Escape") return ESC;
  if (event.key === "Backspace") return BACKSPACE;
  if (event.key === "Enter") return ENTER;
  if (event.key.length !== 1 || event.key === " ") return null;
  return event.key;
}

export type ElementLike = {
  tagName: string;
  isContentEditable?: boolean;
  type?: string;
  getAttribute(name: string): string | null;
};

const NON_TEXT_INPUTS = new Set(["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"]);
const TEXT_ROLES = new Set(["textbox", "searchbox", "combobox", "spinbutton"]);

// True for anything that takes typing: text inputs, textareas, selects (they type-ahead),
// contenteditable and ARIA text boxes. Pass the deepest focused element (inside shadow roots).
export function isEditable(element: ElementLike | null | undefined): boolean {
  if (!element) return false;
  if (element.isContentEditable) return true;
  const tag = element.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag === "input") return !NON_TEXT_INPUTS.has((element.type || element.getAttribute("type") || "text").toLowerCase());
  const role = element.getAttribute("role");
  return role !== null && TEXT_ROLES.has(role.toLowerCase());
}

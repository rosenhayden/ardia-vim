// Is the page dark? Decides which palette the help, status and find bar use. Pure helpers plus one
// DOM reader.

export type Rgba = { r: number; g: number; b: number; a: number };

export function parseColor(value: string): Rgba | null {
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(value.trim());
  if (!m) return null;
  let a = m[4] === undefined ? 1 : parseFloat(m[4]);
  if (m[4]?.endsWith("%")) a /= 100;
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a };
}

// WCAG relative luminance, 0 (black) to 1 (white).
export function luminance({ r, g, b }: Rgba): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

// The first opaque-enough background decides; with none, fall back to the color scheme in use.
export function isDarkBackground(backgrounds: readonly string[], schemeIsDark: boolean): boolean {
  for (const value of backgrounds) {
    const color = parseColor(value);
    if (color && color.a >= 0.5) return luminance(color) < 0.2;
  }
  return schemeIsDark;
}

export function pageIsDark(doc: Document = document): boolean {
  const backgrounds = [doc.body, doc.documentElement]
    .filter((el): el is HTMLElement => !!el)
    .map((el) => getComputedStyle(el).backgroundColor);
  const scheme = getComputedStyle(doc.documentElement).colorScheme || "";
  // A page without color-scheme renders on a white canvas whatever the system prefers.
  const dark = /\bdark\b/.test(scheme);
  const light = /\blight\b/.test(scheme);
  const schemeIsDark = dark && (!light || matchMedia("(prefers-color-scheme: dark)").matches);
  return isDarkBackground(backgrounds, schemeIsDark);
}

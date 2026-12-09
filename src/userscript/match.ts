// Chrome match patterns (https://*.example.com/*), for the exclude list. Pure.

const escape = (text: string) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

export function matchPattern(pattern: string): RegExp | null {
  if (pattern === "<all_urls>") return /^(https?|file):/;
  const m = /^(\*|https?|file):\/\/(\*|\*\.[^/*]+|[^/*]+)?(\/.*)$/.exec(pattern);
  if (!m) return null;
  const [, scheme, host = "", path] = m;
  const schemeRe = scheme === "*" ? "https?" : scheme;
  const hostRe = host === "*" ? "[^/]*" : host.startsWith("*.") ? `(?:[^/]*\\.)?${escape(host.slice(2))}` : escape(host);
  const pathRe = path.split("*").map(escape).join(".*");
  return new RegExp(`^${schemeRe}://${hostRe}(?::\\d+)?${pathRe}$`, "i");
}

// URLs are compared without their fragment, as Chrome does.
export function excluded(url: string, patterns: readonly string[]): boolean {
  const bare = url.split("#")[0];
  return patterns.some((pattern) => matchPattern(pattern)?.test(bare) ?? false);
}

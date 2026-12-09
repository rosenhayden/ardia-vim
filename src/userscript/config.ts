// Edit these, then `npm run build` (or edit the same object near the top of dist/ardia-vim.user.js).

export const CONFIG = {
  // Relay browser-level keys (tabs, split panes, Ardia's find bar, zoom, reader) to the ardia-vim plugin.
  // Turn this off if you only install the userscript: those keys then say they need the plugin, and
  // "/", "n" and "N" use a simple in-page find instead of Ardia's.
  relay: true,

  // Sites where ardia-vim does nothing and every key goes to the page. Chrome match patterns; they also
  // become @exclude-match lines in the userscript header, so Ardia doesn't even inject there.
  exclude: [
    "https://mail.google.com/*",
    "https://docs.google.com/*",
    "https://www.figma.com/*",
  ] as string[],

  scrollStep: 70, // pixels per j/k/h/l
  sequenceTimeout: 1200, // ms before a half-typed sequence (g, y, w, z) is dropped
  hintAlphabet: "sadfjklewcmpgh",
};

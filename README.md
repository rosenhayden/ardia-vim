<div align="center">

<img src="assets/icon.svg" width="96" height="96" alt="ardia-vim icon: a keycap with a link-hint label">

# ardia-vim

**Vim keys for the [Ardia](https://github.com/ardia-browser/ardia) browser.**<br>
Scroll, follow links, and drive tabs and split panes without touching the mouse.

[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)
[![Ardia 0.2.50+](https://img.shields.io/badge/Ardia-0.2.50%2B-f59e0b.svg)](https://github.com/ardia-browser/ardia)
![Userscript + plugin](https://img.shields.io/badge/userscript%20%2B%20plugin-manifest%202-6b7280.svg)

</div>

<p align="center">
  <img src="assets/screenshots/hints.png" width="900" alt="Link hints: yellow two-letter labels over every link on Wikipedia's Vim article">
  <br>
  <sub>Press <kbd>f</kbd> and every link gets a label. Type it to follow the link.</sub>
</p>

## Why

Vimium-style extensions stop at the edge of the page. ardia-vim also reaches **Ardia itself**: switch and close tabs, move between split panes, pin, open the command bar, use Ardia's find bar and reader mode, all from the home row.

- **Smooth scrolling.** Hold <kbd>j</kbd> to glide at a steady speed. Tap it to ease one step. The trackpad takes over whenever you use it.
- **Link hints.** These cover links, buttons, `[role=button]` and form controls. They're readable on light and dark pages.
- **Counts.** <kbd>5</kbd><kbd>j</kbd> scrolls five steps and <kbd>3</kbd><kbd>g</kbd><kbd>t</kbd> jumps to tab 3.
- **Out of your way.** It never takes keys while you're typing in a field, while you hold <kbd>⌘</kbd>/<kbd>⌃</kbd>/<kbd>⌥</kbd>, or on sites you exclude.

## Install

You need Ardia 0.2.50 or newer with its `ardia` command line. The build is committed, so there's nothing to compile.

```sh
git clone https://github.com/rosenhayden/ardia-vim && cd ardia-vim
sh scripts/install.sh
```

1. The script installs the userscript and the *Vim Keys* plugin. Reload any open pages.
2. Approve the plugin when Ardia asks, or turn it on later in **Settings › Plugins**. Browser-level keys (tabs, panes, find) need it. Page keys work without it. It asks to see your tabs and their full addresses, and to run Ardia commands ([why](docs/how-it-works.md#the-relay)).
3. Press <kbd>?</kbd> on any page.

To remove it, run `sh scripts/uninstall.sh`.

## Keys

<p align="center">
  <img src="assets/screenshots/help.png" width="900" alt="The help sheet, opened with ?, listing every binding, shown over MDN in dark mode">
  <br>
  <sub>Press <kbd>?</kbd> anywhere for the full list. Keys marked “Ardia” run through the plugin.</sub>
</p>

| | |
| --- | --- |
| <kbd>j</kbd> <kbd>k</kbd> · <kbd>h</kbd> <kbd>l</kbd> | Scroll down / up · left / right |
| <kbd>d</kbd> <kbd>u</kbd> | Half a page down / up |
| <kbd>g</kbd><kbd>g</kbd> · <kbd>G</kbd> | Top · bottom |
| <kbd>f</kbd> · <kbd>F</kbd> | Follow a link · open it in a new tab |
| <kbd>H</kbd> <kbd>L</kbd> · <kbd>r</kbd> | Back / forward · reload |
| <kbd>y</kbd><kbd>y</kbd> · <kbd>g</kbd><kbd>i</kbd> | Copy the URL · focus the first text field |
| <kbd>/</kbd> · <kbd>n</kbd> <kbd>N</kbd> | Find · next / previous match |
| <kbd>K</kbd> <kbd>J</kbd> · <kbd>g</kbd><kbd>t</kbd> <kbd>g</kbd><kbd>T</kbd> | Next / previous tab |
| <kbd>x</kbd> · <kbd>X</kbd> · <kbd>t</kbd> | Close tab · reopen closed tab · new tab |
| <kbd>:</kbd> · <kbd>o</kbd> | Command bar · search tabs |
| <kbd>w</kbd><kbd>w</kbd> · <kbd>w</kbd><kbd>v</kbd> | Next split pane · split beside |
| <kbd>i</kbd> · <kbd>Esc</kbd> | Insert mode (every key goes to the page) · back to normal |

<details>
<summary><b>Every binding</b></summary>

| Keys | Does | Runs in | With a count |
| --- | --- | --- | --- |
| **Scrolling** | | | |
| `j` / `k` | Scroll down / up | page | that many steps |
| `h` / `l` | Scroll left / right | page | that many steps |
| `d` / `u` | Half a page down / up | page | that many half pages |
| `gg` | Top of the page | page | |
| `G` | Bottom of the page | page | |
| **Pages** | | | |
| `H` / `L` | Back / forward | page | that many pages |
| `r` | Reload | page | |
| `yy` | Copy the page's URL | page | |
| **Links and input** | | | |
| `f` | Follow a link or press a button | page | |
| `F` | Open a link in a new tab | page | |
| `gi` | Focus the first text field | page | the nth field |
| **Find** | | | |
| `/` | Find in page (Ardia's find bar) | Ardia | |
| `n` / `N` | Next / previous match | Ardia | |
| **Modes** | | | |
| `i` | Insert mode: every key goes to the page until `Esc` | page | |
| `Esc` | Leave a text field, insert mode, hints or a half-typed key | page | |
| `?` | Show the keys | page | |
| **Tabs** | | | |
| `K` / `J` | Next / previous tab | Ardia | that many tabs |
| `gt` / `gT` | Next / previous tab | Ardia | `3gt` goes to tab 3 (1-8) |
| `g0` / `g$` | First / last tab | Ardia | |
| `x` | Close tab | Ardia | |
| `X` | Reopen closed tab | Ardia | |
| `t` | New tab | Ardia | |
| `:` | Command bar | Ardia | |
| `o` | Search tabs | Ardia | |
| `yt` | Duplicate tab | Ardia | |
| `gp` | Pin or unpin tab | Ardia | |
| **Split view** | | | |
| `ww` / `wp` | Focus next / previous split pane | Ardia | |
| `wv` / `ws` | Open a split pane beside / below | Ardia | |
| **View** | | | |
| `gr` | Toggle reader | Ardia | |
| `zi` / `zo` / `z0` | Zoom in / out / actual size | Ardia | `zi`, `zo`: that many steps |

`u` scrolls up half a page, as in Vim; reopening a closed tab is `X`. Two-key sequences must be finished within 1.2 seconds, and the pill in the bottom-right corner shows what you've typed so far.

</details>

## How it works

Ardia 0.2.50 doesn't let one piece both see your keys and control the browser. A **userscript** can read keys inside pages but can't reach Ardia. A **manifest 2 plugin** can run Ardia commands but can't run code in pages. ardia-vim uses both and passes messages between them through the page's address:

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant US as Userscript<br/>(in the page)
    participant A as Ardia
    participant P as Vim Keys plugin
    You->>US: press K
    US->>A: replaceState to #35;ardia-vim:nextTab, then restore the URL
    A-->>P: tab.navigated (sameDocument)
    P->>P: allowlisted? active tab? under the rate limit?
    P->>A: commands.run("nextTab")
    A-->>You: next tab
```

Page keys such as scrolling, hints and copying never leave the page. The relay adds no back/forward entries, but each relayed key leaves one history row per page; `scripts/clean-history.sh` removes them. A page can fake a marker, but the allowlist means it can only do what one key in that tab could.

The full story covers the bridges that didn't work, the relay protocol, its safety rules and every limit: **[docs/how-it-works.md](docs/how-it-works.md)**.

## Settings

Edit [`src/userscript/config.ts`](src/userscript/config.ts), run `npm run build`, then `sh scripts/install.sh` again.

| Setting | Default | What it does |
| --- | --- | --- |
| `relay` | `true` | Send browser-level keys to the plugin. With `false`, `/`, `n` and `N` use an in-page find instead. |
| `exclude` | Gmail, Google Docs, Figma | Match patterns where ardia-vim stays out entirely. Ardia doesn't even inject the script there. |
| `scrollStep` | `70` | Pixels per `j`/`k`/`h`/`l`. |
| `smoothScroll` | `true` | Glide instead of jumping. Off automatically when macOS's Reduce Motion is on. |
| `scrollEasing` | `40` | How floaty the glide is, in ms. A single `j` settles in about 6.6 times this. |
| `sequenceTimeout` | `1200` | ms to finish a two-key sequence. |
| `hintAlphabet` | `sadfjklewcmpgh` | Characters for hint labels. |

The plugin has one switch, in **Settings › Plugins › Vim Keys**: *Run keys relayed from pages*.

## Development

<details>
<summary>Build, test and try it</summary>

Node 23.6 or newer, which runs the TypeScript tests directly.

```sh
npm install                # esbuild, typescript, @types/node
npm run fetch-sdk          # Ardia's plugin SDK at v0.2.50 into vendor/ (only to rebuild the plugin)
npm run build              # dist/ardia-vim.user.js and plugin/ardia-vim/dist/index.js
npm test                   # node --test
npm run typecheck
npm run check              # ardia plugins check plugin/ardia-vim
npm run try -- --url https://developer.mozilla.org/   # ardia scripts test in a tab of its own
```

The source layout is in [docs/how-it-works.md](docs/how-it-works.md#source-layout).

</details>

## License

[GPL-3.0](LICENSE). The plugin bundles Ardia's GPL-3.0 plugin SDK.

<img src="assets/icon.svg" width="64" height="64" alt="">

# ardia-vim

Vim-style keyboard navigation for [Ardia](https://github.com/ardia-browser/ardia). It works like Vimium in the page: `j`/`k` scrolling, link hints, `gg`/`G`, counts such as `5j`. It also reaches Ardia's own features, which a Chrome extension can't: tabs, split panes, pins, the command bar, Ardia's find bar and reader.

It comes in two parts:

- **A userscript** (`dist/ardia-vim.user.js`) handles every key inside web pages.
- **A small manifest 2 plugin** (`plugin/ardia-vim`, shown in Ardia as *Vim Keys*) runs the browser-level keys that the userscript relays to it.

The userscript works without the plugin. The browser-level keys then show a short "needs the ardia-vim plugin" note instead.

## Keys

Press `?` on any page to see this list.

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
| `f` | Follow a link or press a button (links, buttons, `[role=button]`, form controls) | page | |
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
| `x` | Close tab | Ardia | (count ignored) |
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

"Ardia" means the key is relayed to the plugin. Without the plugin, `/`, `n` and `N` fall back to a simple find inside the page (with `relay: false`, see [Settings](#settings)).

ardia-vim never takes a key from you in these cases:

- **Text fields.** While focus is in an input, textarea, select, contenteditable or `role=textbox`/`searchbox`/`combobox` element, every key goes to the page, including inputs inside shadow DOM. `Esc` blurs the field, and the page still sees that `Esc`.
- **Modifier keys.** A key held with Cmd, Ctrl or Option always goes to the page or to Ardia. So Ardia's own shortcuts and the page's shortcuts keep working.
- **Space, arrows and other named keys.** These go to the page. So do bare keys that aren't bound, such as `q` or `0`.

`u` scrolls up half a page, as in Vim. Reopening a closed tab is `X`.

Two-key sequences (`gg`, `yy`, `gt`, `ww`, `zi`) must be finished within 1.2 seconds. The status pill in the bottom-right corner shows what you've typed so far.

## How it works, and its limits

### Why there are two parts

Ardia 0.2.50 reads plugin manifests up to version 2. A manifest 2 plugin can add commands, hooks, settings and views, but it can't run code inside web pages. Page scripts arrive in manifest 3, which this Ardia rejects ("needs a newer Ardia"). Ardia's userscripts can run in pages, but they get no `GM_*` APIs and no bridge to Ardia. The *Ardia Scripts* extension that Ardia generates for them holds content scripts only. So no single piece can both see your keys and switch tabs.

### Looking for a bridge

I read Ardia's source (tag `v0.2.50` and `main`) and tested the running app.

- **Userscript APIs.** There are none. `ardia scripts --help` and `docs/config.mdx` say: "There are no `GM_*` APIs". `crates/ardia-app/src/user_scripts.rs` limits the generated extension's manifest to `manifest_version`, `name`, `version`, `description` and `content_scripts` ("Ardia Scripts can only hold content scripts").
- **`PageMessageListener`.** It isn't a bridge to web pages. In the plugin SDK (`packages/plugin-sdk/src/types.ts`, `runtime.ts`, `api.ts`), `onPageMessage(message, view)` carries messages from the plugin's *own* pages: `ardia.pages.open()` and panels such as `web/index.html` in `tests/fixtures/plugins/v2-showcase`. Web pages can't post to it.
- **`ardia://` URLs.** These are internal pages: settings, history, newtab and so on. Destructive ones are blocked, and no `ardia://` URL runs a command (`crates/ardia-app/src/links.rs`, `reconcile.rs`).
- **Ardia's internal page script.** `crates/ardia-engine/src/page_script.js` and the `ac_linux_page_messages` code use a private `post` channel. It accepts a fixed set of message kinds (theme, peek, selection and so on), none of them a command.
- **Manifest 3's page bridge.** `plugins/v3/bridge_shim.rs` is exactly what this project needs, but it's manifest 3 only.
- **Same-document navigations.** These do reach plugins. A v2 plugin can subscribe to the `tab.navigated` hook, which reports `{tabId, windowId, url, sameDocument}`. With the `fullUrls` permission, `url` includes the fragment. `history.replaceState` from a page fires that event. I tested this with `ardia events tab.navigated --full-urls`. Two `replaceState` calls in the same task (set, then restore) both arrived, in order, as `sameDocument: true` events. So did bursts of three.

### The relay

When you press a browser-level key, the userscript does this in one synchronous step:

```js
history.replaceState(state, "", "<this page>#ardia-vim:nextTab");
history.replaceState(state, "", "<this page>");   // straight back
```

The plugin's `tab.navigated` hook sees the marker and runs the command with `ardia.commands.run(command, {windowId})`. The full protocol is in [`src/shared/protocol.ts`](src/shared/protocol.ts): `#ardia-vim:<command>[:<arg>][*<times>]`.

`replaceState` adds no back/forward entry and fires no `hashchange` or `popstate`. The userscript runs in an isolated world, so page code doesn't see the calls. One exception: pages that listen to the Navigation API's `navigate` event do see them.

The plugin only acts on a marker when all of these hold:

- The command is on an allowlist of 23 commands, with checked arguments. For example, `selectTab` only accepts 1-8, and there's no `closeAllTabs` or `openSettings`.
- The marker came from the active tab of the focused window.
- Fewer than 30 markers arrived in the last second.

A hostile page can fake a marker, because the marker is just a URL. But under these rules it can only do what you could do from that tab with one key: switch tabs, close itself, open the command bar. Settings › Plugins › Vim Keys has a switch that turns the relay off.

### The cost: history rows

Chromium's history records same-document navigations, so each relayed key leaves a row such as `https://site/page#ardia-vim:nextTab` in Ardia's history. It also counts one extra visit to the page. The marker for a given command is always the same string, so you get at most one row per page and command. To remove them:

```sh
sh scripts/clean-history.sh            # every profile, last 365 days
sh scripts/clean-history.sh --days 7 --profile <id from: ardia call profiles.list>
```

### Other limits

- **Top frame only** (`@noframes`). When focus is inside an iframe, such as an embedded editor or video, keys go to that frame. Click the page or press `Esc` to come back.
- **`F` uses `window.open(url, "_blank", "noopener")`.** The link opens in a new foreground tab. Vimium opens it in a background tab. Only links get a new tab. `F` on a button just presses it.
- **Per-site switches.** The plugin can't add a Site Controls switch that turns the userscript off on a site. Manifest 2 `siteSwitches` only drive the plugin's own page bar, and plugins can't reach page scripts. Use the exclude list in [Settings](#settings) instead, or press `i` for insert mode.
- **No feedback from the plugin.** The page can't tell whether the plugin is installed and on. If the browser-level keys do nothing, check Settings › Plugins › Vim Keys.
- **Untested end to end.** The plugin's last step, from the `tab.navigated` hook to `commands.run`, hasn't run inside Ardia, because turning a plugin on needs you to approve its consent sheet. The rest was verified: real events from Ardia, the built bundle and the manifest check (see [Development](#development)).

## Install

You need Ardia with its command line (`ardia`) on your PATH. The built files are committed, so no build step is needed.

```sh
sh scripts/install.sh            # userscript + plugin, then asks Ardia to show the plugin's consent sheet
sh scripts/install.sh --userscript   # userscript only
# or: npm run ardia:install
```

1. The userscript is active once it's installed. Reload any open pages.
2. The plugin starts **off**. Approve the *Vim Keys* sheet when Ardia shows it, or turn it on later in Settings › Plugins. It asks for:
   - **See your tabs:** to check that a key came from the tab you're on.
   - **See whole addresses:** the marker travels in the URL fragment.
   - **Run Ardia commands.**

For a userscript-only setup, set `relay: false` in `src/userscript/config.ts` and run `npm run build` first. Then `/`, `n` and `N` use the in-page find.

### Uninstall

```sh
sh scripts/uninstall.sh          # or: npm run ardia:uninstall
sh scripts/clean-history.sh      # optional: remove relay rows from history
```

## Settings

Edit [`src/userscript/config.ts`](src/userscript/config.ts) and run `npm run build`. You can also edit the same `CONFIG` object near the top of `dist/ardia-vim.user.js`, but its `@exclude-match` header lines won't follow. Then run `sh scripts/install.sh` again.

- `relay`: send browser-level keys to the plugin. Default `true`.
- `exclude`: Chrome match patterns where ardia-vim does nothing. They become `@exclude-match` lines, so Ardia doesn't inject the script there at all. Defaults: Gmail, Google Docs and Figma, which have their own keyboard UIs.
- `scrollStep`: pixels per step. Default 70.
- `smoothScroll`: glide instead of jumping, for `j`/`k`/`h`/`l`, `d`/`u` and `gg`/`G`. Holding a key scrolls at a steady speed. It's off automatically when macOS's Reduce Motion is on, and wheel or trackpad scrolling takes over mid-glide. Default `true`.
- `scrollEasing`: how floaty the glide is, in ms. A single `j` settles in about 6.6 times this. Default 40.
- `sequenceTimeout`: ms to finish a two-key sequence. Default 1200.
- `hintAlphabet`: characters used for hint labels.

The plugin has one setting, in Settings › Plugins › Vim Keys: **Run keys relayed from pages**.

## Development

Node 23.6 or newer (tests run TypeScript directly); no bun needed.

```sh
npm install                # esbuild, typescript, @types/node
npm run fetch-sdk          # Ardia's plugin SDK at v0.2.50 -> vendor/ (not on npm; only needed to rebuild the plugin)
npm run build              # dist/ardia-vim.user.js and plugin/ardia-vim/dist/index.js
npm test                   # node --test
npm run typecheck
npm run check              # ardia plugins check plugin/ardia-vim
npm run try -- --url https://developer.mozilla.org/   # ardia scripts test in a tab of its own
```

### Layout

| Path | What it is |
| --- | --- |
| `src/shared/protocol.ts` | Marker format and command allowlist, shared by both halves |
| `src/userscript/parser.ts` | Pure key-sequence parser: counts, sequences, timeout |
| `src/userscript/dispatch.ts` | Pure routing (`route`) and actions → effects (`effectsFor`) |
| `src/userscript/keys.ts` | Pure key normalization and "is this editable" |
| `src/userscript/bindings.ts` | The key map |
| `src/userscript/hints.ts` | Hint labels (pure) and target collection |
| `src/userscript/effects.ts` | DOM side: scrolling, hints, focus, the relay |
| `src/userscript/ui.ts` | Status pill, hints, help sheet and find bar, in a closed shadow root |
| `src/userscript/theme.ts`, `match.ts` | Dark-page detection; match patterns |
| `src/userscript/main.ts` | Entry: the capture-phase key listener |
| `src/plugin/relay.ts` | Plugin logic: decode, check active tab, rate limit, run |
| `src/plugin/index.ts` | Plugin entry (`definePlugin`) |
| `plugin/ardia-vim/` | The installable plugin: `plugin.json` and the built `dist/index.js` |
| `test/` | Unit tests; `fixtures/tab-navigated.jsonl` holds events Ardia really sent for `K`, `3gt`, `4J`, `x`, `ww` |

The plugin bundle includes Ardia's plugin SDK, which is GPL-3.0.

## License

[GPL-3.0](LICENSE). The plugin bundles Ardia's GPL-3.0 plugin SDK.

# How ardia-vim works

## Why there are two parts

Ardia 0.2.50 reads plugin manifests up to version 2. A manifest 2 plugin can add commands, hooks, settings and views, but it can't run code inside web pages. Page scripts arrive in manifest 3, which this Ardia rejects ("needs a newer Ardia"). Ardia's userscripts can run in pages, but they get no `GM_*` APIs and no bridge to Ardia. The *Ardia Scripts* extension that Ardia generates for them holds content scripts only. So no single piece can both see your keys and switch tabs.

## Looking for a bridge

I read Ardia's source (tag `v0.2.50` and `main`) and tested the running app.

- **Userscript APIs.** There are none. `ardia scripts --help` and `docs/config.mdx` say: "There are no `GM_*` APIs". `crates/ardia-app/src/user_scripts.rs` limits the generated extension's manifest to `manifest_version`, `name`, `version`, `description` and `content_scripts` ("Ardia Scripts can only hold content scripts").
- **`PageMessageListener`.** It isn't a bridge to web pages. In the plugin SDK (`packages/plugin-sdk/src/types.ts`, `runtime.ts`, `api.ts`), `onPageMessage(message, view)` carries messages from the plugin's *own* pages: `ardia.pages.open()` and panels such as `web/index.html` in `tests/fixtures/plugins/v2-showcase`. Web pages can't post to it.
- **`ardia://` URLs.** These are internal pages: settings, history, newtab and so on. Destructive ones are blocked, and no `ardia://` URL runs a command (`crates/ardia-app/src/links.rs`, `reconcile.rs`).
- **Ardia's internal page script.** `crates/ardia-engine/src/page_script.js` and the `ac_linux_page_messages` code use a private `post` channel. It accepts a fixed set of message kinds (theme, peek, selection and so on), none of them a command.
- **Manifest 3's page bridge.** `plugins/v3/bridge_shim.rs` is exactly what this project needs, but it's manifest 3 only.
- **Same-document navigations.** These do reach plugins. A v2 plugin can subscribe to the `tab.navigated` hook, which reports `{tabId, windowId, url, sameDocument}`. With the `fullUrls` permission, `url` includes the fragment. `history.replaceState` from a page fires that event. I tested this with `ardia events tab.navigated --full-urls`. Two `replaceState` calls in the same task (set, then restore) both arrived, in order, as `sameDocument: true` events. So did bursts of three.

## The relay

When you press a browser-level key, the userscript does this in one synchronous step:

```js
history.replaceState(state, "", "<this page>#ardia-vim:nextTab");
history.replaceState(state, "", "<this page>");   // straight back
```

The plugin's `tab.navigated` hook sees the marker and runs the command with `ardia.commands.run(command, {windowId})`. The full protocol is in [`src/shared/protocol.ts`](../src/shared/protocol.ts): `#ardia-vim:<command>[:<arg>][*<times>]`.

`replaceState` adds no back/forward entry and fires no `hashchange` or `popstate`. The userscript runs in an isolated world, so page code doesn't see the calls. One exception: pages that listen to the Navigation API's `navigate` event do see them.

The plugin only acts on a marker when all of these hold:

- The command is on an allowlist of 23 commands, with checked arguments. For example, `selectTab` only accepts 1-8, and there's no `closeAllTabs` or `openSettings`.
- The marker came from the active tab of the focused window.
- Fewer than 30 markers arrived in the last second.

A hostile page can fake a marker, because the marker is just a URL. But under these rules it can only do what you could do from that tab with one key: switch tabs, close itself, open the command bar. Settings › Plugins › Vim Keys has a switch that turns the relay off.

## The cost: history rows

Chromium's history records same-document navigations, so each relayed key leaves a row such as `https://site/page#ardia-vim:nextTab` in Ardia's history. It also counts one extra visit to the page. The marker for a given command is always the same string, so you get at most one row per page and command. To remove them:

```sh
sh scripts/clean-history.sh            # every profile, last 365 days
sh scripts/clean-history.sh --days 7 --profile <id from: ardia call profiles.list>
```

## Other limits

- **Top frame only** (`@noframes`). When focus is inside an iframe, such as an embedded editor or video, keys go to that frame. Click the page or press `Esc` to come back.
- **`F` uses `window.open(url, "_blank", "noopener")`.** The link opens in a new foreground tab. Vimium opens it in a background tab. Only links get a new tab. `F` on a button just presses it.
- **Per-site switches.** The plugin can't add a Site Controls switch that turns the userscript off on a site. Manifest 2 `siteSwitches` only drive the plugin's own page bar, and plugins can't reach page scripts. Use the exclude list in [Settings](../README.md#settings) instead, or press `i` for insert mode.
- **No feedback from the plugin.** The page can't tell whether the plugin is installed and on. If the browser-level keys do nothing, check Settings › Plugins › Vim Keys.
- **Untested end to end.** The plugin's last step, from the `tab.navigated` hook to `commands.run`, hasn't run inside Ardia, because turning a plugin on needs you to approve its consent sheet. The rest was verified: real events from Ardia, the built bundle and the manifest check (see [Development](../README.md#development)).

## Source layout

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

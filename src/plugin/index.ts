// ardia-vim's plugin: runs the browser-level keys (tabs, split panes, find, zoom, reader) that the
// ardia-vim userscript relays from the page. See src/shared/protocol.ts for how the relay works.

import { ardia, definePlugin } from "@ardia/plugin-sdk";
import { createRelay, type Navigated } from "./relay.ts";

const relay = createRelay({
  enabled: () => ardia.settings.get<boolean>("enabled", true) !== false,
  windows: () => ardia.tabs.windows(),
  run: (command, options) => ardia.commands.run(command, options),
  now: () => Date.now(),
  log: (message) => console.warn(message),
});

void definePlugin({
  events: {
    "tab.navigated": (data: Navigated) => {
      void relay.handle(data);
    },
  },
});

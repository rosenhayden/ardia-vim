// Builds dist/ardia-vim.user.js (the userscript) and plugin/ardia-vim/dist/index.js (the plugin).
//   node scripts/build.mjs             both
//   node scripts/build.mjs userscript  just the userscript
//   node scripts/build.mjs plugin      just the plugin (needs vendor/plugin-sdk: npm run fetch-sdk)

import { build } from "esbuild";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const pkg = JSON.parse(readFileSync(root("package.json"), "utf8"));
const which = process.argv[2] ?? "all";

async function buildUserscript() {
  const { CONFIG } = await import(root("src/userscript/config.ts"));
  const header = [
    "// ==UserScript==",
    "// @name         ardia-vim",
    "// @namespace    ardia-vim",
    `// @version      ${pkg.version}`,
    "// @description  Vim-style keys for Ardia: scrolling, link hints, find, and tabs and split panes through the ardia-vim plugin.",
    "// @match        <all_urls>",
    ...CONFIG.exclude.map((pattern) => `// @exclude-match ${pattern}`),
    "// @run-at       document-start",
    "// @inject-into  content",
    "// @noframes",
    "// @grant        none",
    "// ==/UserScript==",
    "",
    "// Built from src/userscript by scripts/build.mjs; edit the source and run `npm run build`.",
    "",
  ].join("\n");

  const result = await build({
    entryPoints: [root("src/userscript/main.ts")],
    bundle: true,
    write: false,
    format: "iife",
    target: "chrome120",
    charset: "utf8",
    legalComments: "none",
    logLevel: "warning",
  });
  const out = root("dist/ardia-vim.user.js");
  writeFileSync(out, header + result.outputFiles[0].text);
  console.log(`built ${out}`);
}

async function buildPlugin() {
  const sdk = root("vendor/plugin-sdk/src/");
  if (!existsSync(sdk)) {
    console.error("vendor/plugin-sdk is missing: run `npm run fetch-sdk` first (the plugin SDK isn't on npm).");
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync(root("plugin/ardia-vim/plugin.json"), "utf8"));
  if (manifest.version !== pkg.version) {
    console.error(`plugin.json version ${manifest.version} differs from package.json ${pkg.version}`);
    process.exit(1);
  }
  const out = root("plugin/ardia-vim/dist/index.js");
  await build({
    entryPoints: [root("src/plugin/index.ts")],
    outfile: out,
    bundle: true,
    format: "iife",
    platform: "neutral",
    target: "es2022",
    jsx: "automatic",
    jsxImportSource: "@ardia/plugin-sdk",
    charset: "utf8",
    legalComments: "none",
    logLevel: "warning",
    alias: {
      "@ardia/plugin-sdk/jsx-runtime": `${sdk}jsxRuntime.ts`,
      "@ardia/plugin-sdk/jsx-dev-runtime": `${sdk}jsxRuntime.ts`,
      "@ardia/plugin-sdk": `${sdk}index.ts`,
    },
    banner: { js: `// ardia-vim plugin ${pkg.version}. Bundles Ardia's plugin SDK (${readFileSync(`${sdk}../TAG`, "utf8").trim()}, GPL-3.0).` },
  });
  console.log(`built ${out}`);
}

if (which === "all" || which === "userscript") await buildUserscript();
if (which === "all" || which === "plugin") await buildPlugin();

// ardia-vim's userscript entry: listens for keys before the page does and routes them.

import { BINDINGS, type ActionId } from "./bindings.ts";
import { CONFIG } from "./config.ts";
import { effectsFor, route, type Mode } from "./dispatch.ts";
import { activateHint, deepActiveElement, run, type Host } from "./effects.ts";
import { collectTargets, hintLabels, hintStep, type Target } from "./hints.ts";
import { isEditable, keyToken } from "./keys.ts";
import { excluded } from "./match.ts";
import { buildKeyMap, EMPTY, feed, isIdle, pendingText, type ParserState } from "./parser.ts";
import { closeHelp, flash, helpOpen, isOwnUi, setStatus, showHints, type HintView } from "./ui.ts";

type Hints = { targets: Target[]; labels: string[]; typed: string; newTab: boolean; view: HintView };

function start(): void {
  const keymap = buildKeyMap<ActionId>(BINDINGS.map((b) => [b.keys, b.action] as const));
  let mode: Mode = "normal";
  let parser: ParserState = EMPTY;
  let hints: Hints | null = null;
  let resetTimer: ReturnType<typeof setTimeout> | undefined;
  const swallowed = new Set<string>(); // codes whose keydown we took, so their keypress/keyup go too

  const showMode = () => setStatus(mode === "insert" ? "-- INSERT --" : mode === "hints" ? "" : pendingText(parser));

  const resetParser = () => {
    parser = EMPTY;
    clearTimeout(resetTimer);
    showMode();
  };

  const stopHints = () => {
    hints?.view.remove();
    hints = null;
    if (mode === "hints") mode = "normal";
    showMode();
  };

  const host: Host = {
    config: CONFIG,
    enterInsert() {
      mode = "insert";
      showMode();
    },
    startHints(newTab) {
      const targets = collectTargets();
      if (targets.length === 0) return flash("Nothing to click here");
      const labels = hintLabels(targets.length, CONFIG.hintAlphabet);
      const view = showHints(targets.map((t) => t.rect), labels, newTab);
      hints = { targets, labels, typed: "", newTab, view };
      view.update("", labels.map((_, i) => i));
      mode = "hints";
      showMode();
    },
  };

  const take = (event: KeyboardEvent) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    swallowed.add(event.code);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.isTrusted) return;
    const target = event.composedPath()[0] as Element | undefined;
    const focused = target instanceof Element ? target : deepActiveElement();
    const decision = route({
      mode,
      token: keyToken(event),
      editable: isEditable(focused as HTMLElement | null) || isEditable(deepActiveElement() as HTMLElement | null),
      ownUi: isOwnUi(event),
      pending: !isIdle(parser),
      helpOpen: helpOpen(),
    });

    switch (decision.kind) {
      case "pass":
        return;
      case "blur": {
        const active = deepActiveElement();
        if (active instanceof HTMLElement) active.blur();
        return; // the page still sees Esc (to close its own popups)
      }
      case "leaveInsert":
        take(event);
        mode = "normal";
        showMode();
        return;
      case "cancelHints":
        take(event);
        stopHints();
        return;
      case "hintKey": {
        take(event);
        if (!hints) return stopHints();
        const step = hintStep(hints.labels, hints.typed, decision.key);
        if (step.kind === "none") return stopHints();
        if (step.kind === "narrow") {
          hints.typed = step.typed;
          hints.view.update(step.typed, step.visible);
          return;
        }
        const { element } = hints.targets[step.index];
        const newTab = hints.newTab;
        stopHints();
        activateHint(element, newTab);
        return;
      }
      case "reset":
        take(event);
        resetParser();
        closeHelp();
        return;
      case "parse": {
        const result = feed(keymap, parser, decision.key, event.timeStamp, CONFIG.sequenceTimeout);
        parser = result.state;
        if (result.kind === "pass") return showMode();
        take(event);
        clearTimeout(resetTimer);
        if (result.kind === "pending") {
          resetTimer = setTimeout(resetParser, CONFIG.sequenceTimeout);
          return showMode();
        }
        showMode();
        if (result.action !== "help") closeHelp();
        for (const effect of effectsFor(result.action, result.count, { relay: CONFIG.relay }, result.keys)) run(effect, host);
        return;
      }
    }
  };

  const onKeyUpOrPress = (event: KeyboardEvent) => {
    if (!swallowed.has(event.code)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === "keyup") swallowed.delete(event.code);
  };

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keypress", onKeyUpOrPress, true);
  window.addEventListener("keyup", onKeyUpOrPress, true);

  // Hints are placed for one layout; scrolling or resizing makes them wrong, so drop them.
  const dropHints = () => hints && stopHints();
  window.addEventListener("scroll", dropHints, { capture: true, passive: true });
  window.addEventListener("resize", dropHints, { passive: true });
  // Leaving the tab (or the window) mid-sequence shouldn't leave a stale "g" waiting.
  window.addEventListener("blur", () => {
    resetParser();
    dropHints();
  });
}

if (window === window.top && !excluded(location.href, CONFIG.exclude)) start();

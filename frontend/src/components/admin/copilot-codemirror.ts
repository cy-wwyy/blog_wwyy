import { Prec, StateEffect, StateField, type Extension } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  keymap,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

import { COPILOT_DEBOUNCE_MS, type CopilotBridge } from "@/lib/copilot";

interface CopilotCompletion {
  suggestion: string;
  pos: number;
}

const setCopilotCompletion = StateEffect.define<CopilotCompletion | null>();

class CopilotGhostWidget extends WidgetType {
  constructor(readonly suggestion: string) {
    super();
  }

  eq(other: CopilotGhostWidget): boolean {
    return other.suggestion === this.suggestion;
  }

  toDOM(): HTMLElement {
    const wrap = document.createElement("span");
    wrap.className = "cm-copilot-ghost";
    wrap.setAttribute("aria-hidden", "true");
    wrap.textContent = this.suggestion;
    const hint = document.createElement("span");
    hint.className = "cm-copilot-hint";
    hint.textContent = " Tab 接受 · Esc 忽略 · Alt+\\ 触发";
    wrap.appendChild(hint);
    return wrap;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

const copilotCompletionField = StateField.define<CopilotCompletion | null>({
  create: () => null,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setCopilotCompletion)) return effect.value;
    }
    if (!value) return null;
    if (tr.docChanged) return null;
    if (tr.selection) {
      const sel = tr.state.selection.main;
      if (!sel.empty || sel.head !== value.pos) return null;
    }
    return value;
  },
  provide: (field) =>
    EditorView.decorations.from(field, (value): DecorationSet => {
      if (!value) return Decoration.none;
      return Decoration.set([
        Decoration.widget({
          widget: new CopilotGhostWidget(value.suggestion),
          side: 1,
        }).range(value.pos),
      ]);
    }),
});

export function createCopilotCodeMirrorExtension(
  bridge: CopilotBridge
): Extension {
  class CopilotViewPlugin {
    private timer: number | null = null;
    private controller: AbortController | null = null;
    private seq = 0;

    private readonly handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || (event.key !== "\\" && event.code !== "Backslash")) {
        return;
      }
      if (!bridge.isEnabled()) return;
      event.preventDefault();
      event.stopPropagation();
      this.cancel();
      if (this.view.state.field(copilotCompletionField) !== null) {
        this.view.dispatch({ effects: setCopilotCompletion.of(null) });
      }
      void this.request();
    };

    constructor(private readonly view: EditorView) {
      view.dom.addEventListener("keydown", this.handleKeyDown, true);
    }

    destroy(): void {
      this.cancel();
      this.view.dom.removeEventListener("keydown", this.handleKeyDown, true);
    }

    update(update: ViewUpdate): void {
      if (update.focusChanged && !update.view.hasFocus) {
        this.cancel();
        window.setTimeout(() => {
          if (
            !this.view.hasFocus &&
            this.view.state.field(copilotCompletionField) !== null
          ) {
            this.view.dispatch({ effects: setCopilotCompletion.of(null) });
          }
        }, 0);
        return;
      }
      if (update.docChanged || update.selectionSet) {
        this.cancel();
        if (update.docChanged) this.schedule();
      }
    }

    private cancel(): void {
      if (this.timer !== null) {
        window.clearTimeout(this.timer);
        this.timer = null;
      }
      this.seq += 1;
      const active = this.controller;
      this.controller = null;
      if (active) {
        active.abort();
        bridge.setLoading?.(false);
      }
    }

    private schedule(): void {
      this.cancel();
      if (!bridge.isEnabled()) return;
      this.timer = window.setTimeout(() => {
        this.timer = null;
        void this.request();
      }, COPILOT_DEBOUNCE_MS);
    }

    private async request(): Promise<void> {
      const view = this.view;
      if (!bridge.isEnabled() || !view.hasFocus) return;
      if (view.state.selection.ranges.length !== 1) return;
      const sel = view.state.selection.main;
      if (!sel.empty) return;
      const doc = view.state.doc.toString();
      const prefix = doc.slice(0, sel.from).slice(-4000);
      const suffix = doc.slice(sel.to, sel.to + 1000);
      if (!prefix.trim() && !suffix.trim()) return;
      if (prefix.trim().length < 2) return;
      const mySeq = ++this.seq;
      const controller = new AbortController();
      this.controller = controller;
      bridge.setLoading?.(true);
      try {
        const suggestion = await bridge.request(
          prefix,
          suffix,
          controller.signal
        );
        if (mySeq !== this.seq || controller.signal.aborted) return;
        if (!suggestion.trim() || !bridge.isEnabled()) return;
        const currentSel = view.state.selection.main;
        if (!currentSel.empty || currentSel.head !== sel.head) return;
        if (view.state.doc.toString() !== doc) return;
        view.dispatch({
          effects: setCopilotCompletion.of({ suggestion, pos: sel.head }),
        });
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        // Copilot failures stay silent so typing is never interrupted.
      } finally {
        if (this.controller === controller) {
          this.controller = null;
          bridge.setLoading?.(false);
        }
      }
    }
  }

  const keymapExtension = Prec.highest(
    keymap.of([
      {
        key: "Tab",
        run: (view) => {
          const completion = view.state.field(copilotCompletionField);
          if (!completion) return false;
          const sel = view.state.selection.main;
          if (!sel.empty || sel.head !== completion.pos) return false;
          view.dispatch({
            changes: {
              from: completion.pos,
              to: completion.pos,
              insert: completion.suggestion,
            },
            selection: {
              anchor: completion.pos + completion.suggestion.length,
            },
            effects: setCopilotCompletion.of(null),
            userEvent: "input.complete",
          });
          return true;
        },
      },
      {
        key: "Escape",
        run: (view) => {
          const completion = view.state.field(copilotCompletionField);
          if (!completion) return false;
          view.dispatch({ effects: setCopilotCompletion.of(null) });
          return true;
        },
      },
    ])
  );

  return [
    copilotCompletionField,
    ViewPlugin.fromClass(CopilotViewPlugin),
    keymapExtension,
  ];
}

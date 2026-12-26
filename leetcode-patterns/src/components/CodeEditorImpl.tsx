import { useEffect, useRef, useState } from "react";
import { Annotation, Compartment, EditorState, Prec, type Extension } from "@codemirror/state";
import { EditorView, drawSelection, keymap } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { Keyboard } from "lucide-react";
import type { CodeEditorProps } from "./CodeEditor";
import { EDITOR_SURFACE } from "./codeEditorSurface";

const KEYMAP_KEY = "leetcards:submit:keymap";

type KeymapMode = "default" | "vim";
const MODES: { id: KeymapMode; label: string }[] = [
  { id: "default", label: "Default" },
  { id: "vim", label: "Vim" },
];

function readMode(): KeymapMode {
  try {
    const v = localStorage.getItem(KEYMAP_KEY);
    return v === "vim" ? "vim" : "default";
  } catch {
    return "default";
  }
}

/** Marks a doc replacement that came from the `value` prop, so it is not echoed to onChange. */
const External = Annotation.define<boolean>();

/** Reports whether vim is in insert mode; null while vim is not the active keymap. */
type VimInsertProbe = (view: EditorView) => boolean;

// The vim keymap is a separate chunk, fetched only when selected.
async function loadKeymap(mode: KeymapMode): Promise<{ ext: Extension; inInsert: VimInsertProbe | null }> {
  if (mode === "vim") {
    const { vim, getCM } = await import("@replit/codemirror-vim");
    return {
      ext: vim({ status: true }),
      inInsert: (view) => getCM(view)?.state.vim?.insertMode ?? true,
    };
  }
  return { ext: [], inInsert: null };
}

// Same look as the textarea this replaced: colours and font come from the wrapper.
const theme = EditorView.theme({
  "&": { height: "100%", color: "inherit", backgroundColor: "transparent" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "inherit", overflow: "auto" },
  ".cm-content": { padding: "16px", caretColor: "currentColor" },
  ".cm-line": { padding: "0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "currentColor" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": {
    backgroundColor: "rgba(34, 211, 238, 0.28)",
  },
  ".cm-panels": {
    backgroundColor: "transparent",
    color: "inherit",
    fontSize: "11px",
  },
  ".cm-panels.cm-panels-bottom": { borderTop: "1px solid rgba(127, 127, 127, 0.25)" },
  ".cm-vim-panel": { padding: "2px 16px", fontFamily: "inherit" },
  ".cm-vim-panel input": { color: "inherit", fontFamily: "inherit" },
});

export default function CodeEditorImpl({ value, onChange, onSubmit, ariaLabel }: CodeEditorProps) {
  const [mode, setMode] = useState<KeymapMode>(readMode);
  const [loadError, setLoadError] = useState(false);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const keymapSlot = useRef(new Compartment());
  const vimInsert = useRef<VimInsertProbe | null>(null);
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmit);
  const initialValue = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
    onSubmitRef.current = onSubmit;
  });

  // Create the editor once.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: initialValue.current,
        extensions: [
          // Cmd/Ctrl+Enter submits in every keymap and every vim mode.
          Prec.highest(
            EditorView.domEventHandlers({
              keydown(e) {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  onSubmitRef.current?.();
                  return true;
                }
                return false;
              },
            }),
          ),
          keymapSlot.current.of([]),
          history(),
          drawSelection(),
          EditorState.tabSize.of(4),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            "aria-label": ariaLabel ?? "Code",
            spellcheck: "false",
            autocapitalize: "off",
            autocorrect: "off",
          }),
          keymap.of([
            {
              key: "Tab",
              run(v) {
                // Outside vim insert mode Tab is not a text key.
                if (vimInsert.current && !vimInsert.current(v)) return true;
                v.dispatch(v.state.replaceSelection("    "), { scrollIntoView: true, userEvent: "input" });
                return true;
              },
            },
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          EditorView.updateListener.of((u) => {
            if (!u.docChanged) return;
            if (u.transactions.some((t) => t.annotation(External))) return;
            onChangeRef.current(u.state.doc.toString());
          }),
          theme,
        ],
      }),
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once; ariaLabel is static
  }, []);

  // Follow the controlled value (problem switch, reset, language switch).
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current === value) return;
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      annotations: External.of(true),
    });
  }, [value]);

  // Swap the keymap in place; the document and undo history are untouched.
  useEffect(() => {
    let cancelled = false;
    loadKeymap(mode)
      .then(({ ext, inInsert }) => {
        const view = viewRef.current;
        if (cancelled || !view) return;
        vimInsert.current = inInsert;
        view.dispatch({ effects: keymapSlot.current.reconfigure(ext) });
        setLoadError(false);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  function chooseMode(next: KeymapMode) {
    setMode(next);
    try {
      localStorage.setItem(KEYMAP_KEY, next);
    } catch {
      /* quota — ignore */
    }
    viewRef.current?.focus();
  }

  return (
    <div>
      <div className="flex items-center justify-end gap-2 pb-2">
        {loadError && <span className="text-[11px] text-rose-700">Couldn't load that keymap.</span>}
        <div
          role="radiogroup"
          aria-label="Editor keybindings"
          data-testid="editor-keymap"
          className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-slate-500"
        >
          <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
          <span aria-hidden="true">Keys</span>
          <div className="flex rounded-md border border-slate-900/10 p-0.5 normal-case tracking-normal">
            {MODES.map((m) => {
              const selected = m.id === mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-keymap-option={m.id}
                  onClick={() => chooseMode(m.id)}
                  className={`rounded px-2.5 py-0.5 text-xs cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-cyan-400/40 focus:outline-none ${
                    selected
                      ? "bg-cyan-100 text-cyan-700 font-medium"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div
        ref={hostRef}
        data-keymap={mode}
        className={`${EDITOR_SURFACE} overflow-hidden resize-y focus-within:ring-2 focus-within:ring-cyan-400/40`}
        style={{ height: 420, minHeight: 160 }}
      />
    </div>
  );
}

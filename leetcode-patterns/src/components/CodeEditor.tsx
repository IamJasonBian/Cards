import { lazy, Suspense } from "react";
import { EDITOR_SURFACE } from "./codeEditorSurface";

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** Called on Cmd/Ctrl+Enter. */
  onSubmit?: () => void;
  ariaLabel?: string;
}

// CodeMirror is its own chunk so views that never show the editor don't pay for it.
const CodeEditorImpl = lazy(() => import("./CodeEditorImpl"));

/** Code box with a Default / Vim keybinding picker (remembered in localStorage). */
export function CodeEditor(props: CodeEditorProps) {
  return (
    <Suspense
      fallback={
        <pre
          aria-busy="true"
          className={`${EDITOR_SURFACE} p-4 mt-[34px] overflow-hidden whitespace-pre-wrap`}
          style={{ height: 420 }}
        >
          {props.value}
        </pre>
      }
    >
      <CodeEditorImpl {...props} />
    </Suspense>
  );
}

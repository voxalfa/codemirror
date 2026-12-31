import type { LSPClient } from "@codemirror/lsp-client";
import { type EditorState, StateEffect, StateField } from "@codemirror/state";
import type {
  Diagnostic,
  PublishDiagnosticsParams,
} from "vscode-languageserver-protocol";

export interface PreviewError {
  line: number;
  column: number;
  message: string;
  code?: string;
}

export interface PreviewDiagnostics {
  errors: PreviewError[];
  warnings: PreviewError[];
  ready: boolean;
}

const setPreviewDiagnostics = StateEffect.define<PreviewDiagnostics>();
const setLspDiagnostics = StateEffect.define<Diagnostic[]>();

const lspDiagnosticsField = StateField.define<Diagnostic[]>({
  create: () => [],
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setLspDiagnostics)) {
        return effect.value;
      }
    }

    return transaction.docChanged ? [] : value;
  },
});

const diagnosticsField = StateField.define<PreviewDiagnostics>({
  create: () => ({ errors: [], warnings: [], ready: false }),
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setPreviewDiagnostics)) {
        return effect.value;
      }
    }

    // Keep the last diagnostics while editing untils server sends new ones
    return transaction.docChanged && value.ready
      ? { ...value, ready: false }
      : value;
  },
});

function captureDiagnostics(
  client: LSPClient,
  params: PublishDiagnosticsParams,
): boolean {
  const file = client.workspace.getFile(params.uri);

  if (!file || (params.version != null && params.version !== file.version)) {
    return false;
  }

  const view = file.getView();

  if (!view) {
    return false;
  }

  const errors: PreviewError[] = [];
  const warnings: PreviewError[] = [];

  for (const diagnostic of params.diagnostics) {
    const severity = diagnostic.severity ?? 1;

    if (severity !== 1 && severity !== 2) {
      continue;
    }

    const entry: PreviewError = {
      line: diagnostic.range.start.line + 1,
      column: diagnostic.range.start.character + 1,
      message:
        typeof diagnostic.message === "string"
          ? diagnostic.message
          : diagnostic.message.value,
      code: diagnostic.code ? String(diagnostic.code) : undefined,
    };

    if (severity === 1) {
      errors.push(entry);
    } else {
      warnings.push(entry);
    }
  }

  view.dispatch({
    effects: [
      setPreviewDiagnostics.of({ errors, warnings, ready: true }),
      setLspDiagnostics.of(params.diagnostics),
    ],
  });

  return false;
}

function toPreviewDiagnostics(state: EditorState): PreviewDiagnostics {
  return state.field(diagnosticsField);
}

export {
  captureDiagnostics,
  diagnosticsField,
  lspDiagnosticsField,
  toPreviewDiagnostics,
};

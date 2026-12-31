import {
  hoverTooltips,
  LSPClient,
  serverCompletionSource,
  serverDiagnostics,
  signatureHelp,
} from "@codemirror/lsp-client";
import { EditorState } from "@codemirror/state";
import { captureDiagnostics } from "./diagnostics";

const LANGUAGE_ID = "voxalfa";

function createLspClient(rootUri: string): LSPClient {
  return new LSPClient({
    rootUri,
    timeout: 5000,
    notificationHandlers: {
      "textDocument/publishDiagnostics": captureDiagnostics,
    },
    extensions: [
      hoverTooltips(),
      signatureHelp(),
      EditorState.languageData.of(() => [
        { autocomplete: serverCompletionSource },
      ]),
      serverDiagnostics(),
    ],
  });
}

export { createLspClient, LANGUAGE_ID };

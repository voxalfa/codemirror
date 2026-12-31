import { LSPPlugin } from "@codemirror/lsp-client";
import { RangeSet, StateEffect, StateField } from "@codemirror/state";
import {
  type Command,
  type EditorView,
  GutterMarker,
  gutterLineClass,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import type {
  CodeAction,
  CodeActionParams,
  Command as LspCommand,
  TextEdit,
} from "vscode-languageserver-protocol";
import { lspDiagnosticsField } from "./diagnostics";

const listeners = new Set<() => void>();

let currentActions: CodeAction[] = [];
let requestId = 0;

export interface PopupAnchor {
  left: number;
  top: number;
  bottom: number;
}

export interface CodeActionPopupState {
  actions: CodeAction[];
  anchor: PopupAnchor;
}

let popupState: CodeActionPopupState | null = null;
const popupListeners = new Set<() => void>();

function setPopupState(state: CodeActionPopupState | null) {
  popupState = state;

  for (const listener of popupListeners) {
    listener();
  }
}

function closeCodeActionPopup() {
  setPopupState(null);
}

function subscribeCodeActionPopup(listener: () => void) {
  popupListeners.add(listener);

  return () => {
    popupListeners.delete(listener);
  };
}

function getCodeActionPopup() {
  return popupState;
}

function setCurrentActions(actions: CodeAction[]) {
  currentActions = actions;

  for (const listener of listeners) {
    listener();
  }
}

function subscribeCodeActions(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getCodeActions() {
  return currentActions;
}

const setAvailable = StateEffect.define<boolean>();

const availableField = StateField.define<boolean>({
  create: () => false,
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setAvailable)) {
        return effect.value;
      }
    }

    return value;
  },
});

class CodeActionLineMarker extends GutterMarker {
  elementClass = "cm-code-action-line";
}

const codeActionLineMarker = new CodeActionLineMarker();

const codeActionLineClass = gutterLineClass.compute(
  ["selection", availableField],
  (state) => {
    if (!state.field(availableField)) {
      return RangeSet.empty;
    }

    const line = state.doc.lineAt(state.selection.main.head);

    return RangeSet.of([codeActionLineMarker.range(line.from)]);
  },
);

function isCodeAction(action: CodeAction | LspCommand): action is CodeAction {
  return "kind" in action || "edit" in action || "diagnostics" in action;
}

function applyEdits(view: EditorView, edits: TextEdit[]) {
  const plugin = LSPPlugin.get(view);

  if (!plugin) return;

  const changes = edits
    .map((edit) => ({
      from: plugin.fromPosition(edit.range.start, view.state.doc),
      to: plugin.fromPosition(edit.range.end, view.state.doc),
      insert: edit.newText,
    }))
    .sort((a, b) => a.from - b.from);

  view.dispatch({ changes, userEvent: "lsp.codeAction" });
}

function applyCodeAction(view: EditorView, action: CodeAction) {
  const plugin = LSPPlugin.get(view);

  if (!plugin) return;

  const edits = action.edit?.changes?.[plugin.uri];

  if (edits && edits.length > 0) {
    applyEdits(view, edits);
  }
}

async function loadCodeActions(view: EditorView): Promise<CodeAction[]> {
  const plugin = LSPPlugin.get(view);

  if (!plugin) {
    setCurrentActions([]);
    return [];
  }

  plugin.client.sync();

  const selection = view.state.selection.main;
  const head = selection.head;
  const doc = view.state.doc;
  const token = ++requestId;
  const startLine = doc.lineAt(selection.from);
  const endLine = doc.lineAt(selection.to);

  const range = {
    start: plugin.toPosition(startLine.from),
    end: plugin.toPosition(endLine.to),
  };

  const diagnostics = view.state
    .field(lspDiagnosticsField)
    .filter(
      (diagnostic) =>
        diagnostic.range.start.line <= range.end.line &&
        diagnostic.range.end.line >= range.start.line,
    );

  const params: CodeActionParams = {
    textDocument: { uri: plugin.uri },
    range,
    context: { diagnostics },
  };

  try {
    const result = await plugin.client.request<
      CodeActionParams,
      (CodeAction | LspCommand)[] | null
    >("textDocument/codeAction", params);

    if (
      token !== requestId ||
      view.state.selection.main.head !== head ||
      view.state.doc !== doc
    ) {
      return [];
    }

    const actions = (result ?? []).filter(isCodeAction);

    setCurrentActions(actions);
    view.dispatch({ effects: setAvailable.of(actions.length > 0) });

    return actions;
  } catch {
    setCurrentActions([]);
    return [];
  }
}

async function openCodeActionPopup(view: EditorView, anchor?: PopupAnchor) {
  const actions = await loadCodeActions(view);

  if (actions.length === 0) {
    closeCodeActionPopup();
    return;
  }

  const position = anchor ?? view.coordsAtPos(view.state.selection.main.head);

  if (!position) return;

  setPopupState({
    actions,
    anchor: {
      left: position.left,
      top: position.top,
      bottom: position.bottom,
    },
  });
}

const codeActions: Command = (view) => {
  void openCodeActionPopup(view);
  return true;
};

const actionWatcher = ViewPlugin.fromClass(
  class {
    private timer: number | null = null;
    private readonly view: EditorView;

    private readonly onMouseDown = (event: MouseEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest(".cm-code-action-line")
      ) {
        event.preventDefault();
        event.stopPropagation();
        void openCodeActionPopup(
          this.view,
          event.target.getBoundingClientRect(),
        );
      }
    };

    constructor(view: EditorView) {
      this.view = view;
      this.schedule(view);
      view.dom.addEventListener("mousedown", this.onMouseDown, true);
    }

    update(update: ViewUpdate) {
      if (update.selectionSet || update.docChanged) {
        closeCodeActionPopup();
        setCurrentActions([]);
        this.schedule(update.view);
      }
    }

    destroy() {
      closeCodeActionPopup();
      this.view.dom.removeEventListener("mousedown", this.onMouseDown, true);

      if (this.timer !== null) {
        window.clearTimeout(this.timer);
      }
    }

    private schedule(view: EditorView) {
      if (this.timer !== null) {
        window.clearTimeout(this.timer);
      }

      this.timer = window.setTimeout(() => {
        this.timer = null;
        void loadCodeActions(view);
      }, 150);
    }
  },
);

const codeActionsExtension = [
  availableField,
  codeActionLineClass,
  actionWatcher,
];

export {
  applyCodeAction,
  closeCodeActionPopup,
  codeActions,
  codeActionsExtension,
  getCodeActionPopup,
  getCodeActions,
  subscribeCodeActionPopup,
  subscribeCodeActions,
};

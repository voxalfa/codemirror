import type { Extension } from "@codemirror/state";
import { type EditorView, ViewPlugin } from "@codemirror/view";
import { getCM, vim } from "@replit/codemirror-vim";

const VIM_EVENTS = [
  "vim-mode-change",
  "vim-command-done",
  "vim-keypress",
  "dialog",
];

type VimStatusListener = (status: string | null) => void;

function formatVimStatus(view: EditorView): string | null {
  const vimState = getCM(view)?.state.vim;

  if (!vimState) {
    return null;
  }

  const mode = (vimState.mode ?? "normal").toUpperCase();
  const status = vimState.status ? ` ${vimState.status}` : "";

  return `--${mode}-- ${status}`;
}

function isVimNormalMode(view: EditorView): boolean {
  const vimState = getCM(view)?.state.vim;

  return vimState ? !vimState.insertMode : false;
}

function vimExtension(enabled: boolean): Extension {
  return enabled ? vim() : [];
}

function vimStatusBridge(onStatus: VimStatusListener): Extension {
  return ViewPlugin.fromClass(
    class {
      private cm: ReturnType<typeof getCM> = null;

      private readonly sync = () => {
        if (this.cm) {
          onStatus(formatVimStatus(this.cm.cm6));
        }
      };

      constructor(view: EditorView) {
        this.bind(view);
      }

      update(update: { view: EditorView }) {
        if (getCM(update.view) !== this.cm) {
          this.unbind();
          this.bind(update.view);
        }
      }

      destroy() {
        this.unbind();
        onStatus(null);
      }

      private bind(view: EditorView) {
        this.cm = getCM(view);

        if (!this.cm) {
          onStatus(null);
          return;
        }

        for (const event of VIM_EVENTS) {
          this.cm.on(event, this.sync);
        }

        this.sync();
      }

      private unbind() {
        if (!this.cm) {
          return;
        }

        for (const event of VIM_EVENTS) {
          this.cm.off(event, this.sync);
        }

        this.cm = null;
      }
    },
  );
}

export {
  isVimNormalMode,
  type VimStatusListener,
  vimExtension,
  vimStatusBridge,
};

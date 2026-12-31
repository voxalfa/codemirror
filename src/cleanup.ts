import type { Transaction } from "@codemirror/state";
import { ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { lyricContent, slurPairs, solfaContent } from "./structure";

function deletedRanges(transaction: Transaction) {
  const ranges: { from: number; to: number }[] = [];

  transaction.changes.iterChangedRanges((from, to) => {
    if (to > from) {
      ranges.push({ from, to });
    }
  });

  return ranges;
}

function orphanTicks(
  transaction: Transaction,
  deleted: { from: number; to: number }[],
) {
  const state = transaction.startState;
  const positions = new Set<number>();
  const lines = new Set<number>();

  for (const range of deleted) {
    const first = state.doc.lineAt(range.from).number;
    const last = state.doc.lineAt(Math.max(range.from, range.to - 1)).number;

    for (let line = first; line <= last; line += 1) {
      lines.add(line);
    }
  }

  for (const number of lines) {
    const line = state.doc.line(number);
    const score = solfaContent(line.text);
    const lyric = score ? null : lyricContent(line.text);
    const contentStart = score ? score.voiceEnd : lyric?.contentStart;
    const content = score ? score.content : lyric?.content;

    if (contentStart === undefined || content === undefined) {
      continue;
    }

    for (const pair of slurPairs(content)) {
      const open = line.from + contentStart + pair.open;
      const close = line.from + contentStart + pair.close;
      const openDeleted = deleted.some(
        (range) => open >= range.from && open < range.to,
      );
      const closeDeleted = deleted.some(
        (range) => close >= range.from && close < range.to,
      );

      if (openDeleted === closeDeleted) {
        continue;
      }

      positions.add(transaction.changes.mapPos(openDeleted ? close : open, -1));
    }
  }

  return [...positions].sort((a, b) => a - b);
}

const cleanup = ViewPlugin.fromClass(
  class {
    update(update: ViewUpdate) {
      if (!update.docChanged || update.transactions.length !== 1) return;

      const transaction = update.transactions[0];

      if (
        !transaction.isUserEvent("delete") ||
        transaction.isUserEvent("delete.slur")
      ) {
        return;
      }

      const deleted = deletedRanges(transaction);

      if (deleted.length === 0) return;

      const positions = orphanTicks(transaction, deleted);

      if (positions.length === 0) return;

      const view = update.view;

      queueMicrotask(() => {
        if (!view.dom.isConnected) return;

        view.dispatch({
          changes: positions.map((pos) => ({ from: pos, to: pos + 1 })),
          userEvent: "delete.slur",
        });
      });
    }
  },
);

export function cleanupExtension() {
  return cleanup;
}

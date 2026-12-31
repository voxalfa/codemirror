import { foldService } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { headerBounds } from "./structure";

function isSectionBoundary(text: string) {
  return text.trim() === "--";
}

function headerRange(state: EditorState) {
  const bounds = headerBounds(state);

  return bounds ? { from: bounds.from, to: bounds.contentTo } : null;
}

function previousNonBlankLine(state: EditorState, number: number) {
  for (let current = number - 1; current >= 1; current -= 1) {
    if (state.doc.line(current).text.trim() !== "") {
      return state.doc.line(current);
    }
  }

  return null;
}

function sectionRange(state: EditorState, lineStart: number) {
  const startLine = state.doc.lineAt(lineStart);

  if (startLine.text.trim() === "") {
    return null;
  }

  const previous = previousNonBlankLine(state, startLine.number);

  if (!previous) {
    return null;
  }

  const previousText = previous.text.trim();
  const startsSection =
    previousText === "---" || isSectionBoundary(previousText);

  if (!startsSection) {
    return null;
  }

  for (let n = startLine.number + 1; n <= state.doc.lines; n += 1) {
    const line = state.doc.line(n);

    if (isSectionBoundary(line.text)) {
      return {
        from: startLine.from,
        to: state.doc.line(n - 1).to,
      };
    }
  }

  return {
    from: startLine.from,
    to: state.doc.line(state.doc.lines).to,
  };
}

export const voxalfaFolding = foldService.of((state, lineStart) => {
  if (lineStart === state.doc.line(1).from) {
    return headerRange(state);
  }

  return sectionRange(state, lineStart);
});

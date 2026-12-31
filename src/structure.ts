import type { EditorState } from "@codemirror/state";

interface HeaderBounds {
  from: number;
  contentTo: number;
}

interface SlurPair {
  open: number;
  close: number;
}

const SOLFA_LINE = /^\s*\[[a-zA-Z][\w-]*\]/;
const LYRIC_LINE = /^\s*\[(?:\d+|\*)\]/;

function headerSeparatorLine(state: EditorState) {
  for (let number = 1; number <= state.doc.lines; number += 1) {
    const line = state.doc.line(number);

    if (line.text.trim() !== "---") {
      continue;
    }

    const next = state.doc.line(Math.min(number + 1, state.doc.lines));
    return next.length === 0 ? next.number : number;
  }

  return null;
}

function headerBounds(state: EditorState): HeaderBounds | null {
  const separator = headerSeparatorLine(state);

  if (separator === null) {
    return null;
  }

  const separatorLine = state.doc.line(separator);

  return {
    from: state.doc.line(1).from,
    contentTo: separatorLine.to,
  };
}

function bodyOffset(text: string): number {
  const lines = text.split("\n");
  const separator = lines.findIndex((line) => line.trim() === "---");

  if (separator === -1) {
    return 0;
  }

  let offset = 0;

  for (let index = 0; index <= separator; index += 1) {
    offset += lines[index].length + 1;
  }

  let lineOffset = offset;

  for (let index = separator + 1; index < lines.length; index += 1) {
    if (lines[index] !== "") {
      return Math.min(lineOffset, text.length);
    }

    lineOffset += lines[index].length + 1;
  }

  return Math.min(lineOffset, text.length);
}

function slurPairs(content: string) {
  const ticks: number[] = [];

  for (let index = 0; index < content.length; index += 1) {
    if (content[index] === "`") {
      ticks.push(index);
    }
  }

  const pairs: SlurPair[] = [];

  for (let index = 0; index + 1 < ticks.length; index += 2) {
    pairs.push({ open: ticks[index], close: ticks[index + 1] });
  }

  return pairs;
}

function solfaContent(text: string) {
  if (!SOLFA_LINE.test(text) || !text.includes("||")) {
    return null;
  }

  const voiceEnd = text.indexOf("]") + 1;
  const solfaEnd = text.indexOf("||", voiceEnd);
  const commentStart = text.indexOf(";", voiceEnd);
  const contentEnd = commentStart === -1 ? text.length : commentStart;
  const end = solfaEnd === -1 ? contentEnd : Math.min(solfaEnd, contentEnd);

  return {
    voiceEnd,
    content: text.slice(voiceEnd, end),
  };
}

function lyricContent(text: string) {
  if (!LYRIC_LINE.test(text)) {
    return null;
  }

  const contentStart = text.indexOf("]") + 1;
  const commentStart = text.indexOf(";", contentStart);
  const end = commentStart === -1 ? text.length : commentStart;

  return {
    contentStart,
    content: text.slice(contentStart, end),
  };
}

export {
  bodyOffset,
  headerBounds,
  lyricContent,
  type SlurPair,
  slurPairs,
  solfaContent,
};

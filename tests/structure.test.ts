import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import {
  bodyOffset,
  lyricContent,
  slurPairs,
  solfaContent,
} from "../src/structure";

describe("bodyOffset", () => {
  it("returns line offset", () => {
    const source = '[#] title="Test"\n\n---\n\n[$] key={C}\n';
    const state = EditorState.create({ doc: source });

    expect(state.doc.lineAt(bodyOffset(source)).number).toBe(5);
    expect(bodyOffset(source)).toBe(source.indexOf("[$]"));
  });
});

describe("solfaContent", () => {
  it("separates the voice marker from the notes", () => {
    expect(solfaContent("[S] |d :r ||")).toEqual({
      voiceEnd: 3,
      content: " |d :r ",
    });
  });

  it("stops at a comment", () => {
    expect(solfaContent("[S] |d :r || ; ignored")).toEqual({
      voiceEnd: 3,
      content: " |d :r ",
    });
  });
});

describe("lyricContent", () => {
  it("splits the verse marker from the lyric content", () => {
    expect(lyricContent("[1] `do re` @@")).toEqual({
      contentStart: 3,
      content: " `do re` @@",
    });
  });

  it("stops at a comment", () => {
    expect(lyricContent("[1] do ; ignored")).toEqual({
      contentStart: 3,
      content: " do ",
    });
  });
});

describe("slurPairs", () => {
  it("pairs opening and closing ticks", () => {
    expect(slurPairs(" |`d :r` |`m :f` ")).toEqual([
      { open: 2, close: 7 },
      { open: 10, close: 15 },
    ]);
  });

  it("ignores an unmatched tick", () => {
    expect(slurPairs(" |`d :r ")).toEqual([]);
  });
});

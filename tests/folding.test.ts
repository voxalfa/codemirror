import { foldable } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { voxalfaFolding } from "../src/folding";
import { headerBounds } from "../src/structure";

function createState(doc: string) {
  return EditorState.create({ doc, extensions: [voxalfaFolding] });
}

describe("voxalfa folding", () => {
  it("folds the header", () => {
    const state = createState(`[#] title="Test"\n\n---\n\n[S] |d :r ||`);
    const line = state.doc.line(1);

    expect(foldable(state, line.from, line.to)).toEqual({
      from: 0,
      to: headerBounds(state)?.contentTo,
    });
  });

  it("folds a section", () => {
    const state = createState("---\n[S] |d :r ||\n[A] |m :f ||\n--\nafter\n");
    const line = state.doc.line(2);

    expect(foldable(state, line.from, line.to)).toEqual({
      from: line.from,
      to: state.doc.line(3).to,
    });
  });
});

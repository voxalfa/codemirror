import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { type Extension, Prec } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import {
  CircleX,
  Info,
  Lightbulb,
  type LucideIcon,
  TriangleAlert,
} from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

export type ThemeMode = "light" | "dark";

const palettes = {
  light: {
    background: "#fbfbfa",
    surface: "#f4f4f2",
    border: "#e4e4e1",
    foreground: "#1d1d1b",
    muted: "#74746f",
    accent: "#8c391f",
    string: "#2b79a2",
  },
  dark: {
    background: "#151513",
    surface: "#1d1d1b",
    border: "#2c2c29",
    foreground: "#e7e7e3",
    muted: "#9a9a93",
    accent: "#d18a5a",
    string: "#7fb4d6",
  },
};

function opacity(color: string, value: number): string {
  const alpha = Math.round(value * 255)
    .toString(16)
    .padStart(2, "0");

  return `${color}${alpha}`;
}

function createHighlightStyle(mode: ThemeMode): HighlightStyle {
  const palette = palettes[mode];

  return HighlightStyle.define([
    { tag: tags.comment, color: palette.muted, fontStyle: "italic" },
    { tag: tags.keyword, color: palette.accent },
    { tag: [tags.operator, tags.separator], color: palette.accent },
    { tag: tags.number, color: palette.accent },
    { tag: tags.string, color: palette.string },
    { tag: tags.bool, color: palette.string },
    { tag: tags.typeName, color: palette.string },
    { tag: tags.variableName, color: palette.foreground },
    { tag: tags.bracket, color: palette.muted },
  ]);
}

function markerIcon(Icon: LucideIcon, color: string): string {
  const markup = renderToStaticMarkup(
    createElement(Icon, { color, size: 24, strokeWidth: 2 }),
  );

  return `url('data:image/svg+xml,${encodeURIComponent(markup)}')`;
}

function createEditorTheme(mode: ThemeMode): Extension {
  const palette = palettes[mode];
  const errorMarker = markerIcon(CircleX, palette.accent);
  const warningMarker = markerIcon(TriangleAlert, "#d9a441");
  const infoMarker = markerIcon(Info, "#6b8fd6");
  const bulbMarker = markerIcon(Lightbulb, palette.accent);

  return [
    EditorView.theme(
      {
        "&": {
          color: palette.foreground,
          backgroundColor: palette.background,
        },
        ".cm-content": {
          caretColor: palette.accent,
        },
        ".cm-cursor, .cm-dropCursor": {
          borderLeftColor: palette.accent,
        },
        ".cm-selectionLayer .cm-selectionBackground": {
          backgroundColor: opacity(palette.accent, 0.18),
        },
        "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground":
          {
            backgroundColor: opacity(palette.accent, 0.3),
          },
        ".cm-activeLine": {
          backgroundColor: opacity(palette.surface, 0.6),
        },
        ".cm-gutters": {
          backgroundColor: palette.background,
          color: palette.muted,
        },
        ".cm-gutters.cm-gutters-before, .cm-gutters.cm-gutters-after": {
          borderRightWidth: "0px",
          borderLeftWidth: "0px",
        },
        ".cm-activeLineGutter": {
          backgroundColor: palette.surface,
          color: palette.accent,
        },
        ".cm-selectionMatch": {
          backgroundColor: opacity(palette.accent, 0.15),
        },
        ".cm-searchMatch": {
          backgroundColor: opacity(palette.accent, 0.3),
        },
        ".cm-searchMatch.cm-searchMatch-selected": {
          backgroundColor: opacity(palette.accent, 0.4),
        },
        ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": {
          backgroundColor: opacity(palette.accent, 0.15),
          outlineColor: palette.muted,
        },
        ".cm-nonmatchingBracket": {
          color: palette.accent,
        },
        ".cm-solfa-note": {
          borderRadius: "3px",
          cursor: "pointer",
          transition: "background-color 120ms ease, box-shadow 120ms ease",
        },
        ".cm-solfa-note:hover": {
          backgroundColor: opacity(palette.accent, 0.14),
          boxShadow: `inset 0 0 0 1px ${opacity(palette.accent, 0.28)}`,
        },
        ".cm-solfa-note-pending": {
          backgroundColor: opacity(palette.accent, 0.22),
          boxShadow: `inset 0 0 0 1px ${palette.accent}`,
        },
        ".cm-tooltip": {
          backgroundColor: palette.surface,
          color: palette.foreground,
          borderColor: palette.border,
        },
        ".cm-tooltip .cm-tooltip-arrow:before": {
          borderTopColor: palette.border,
          borderBottomColor: palette.border,
        },
        ".cm-tooltip .cm-tooltip-arrow:after": {
          borderTopColor: palette.surface,
          borderBottomColor: palette.surface,
        },
        ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
          backgroundColor: opacity(palette.accent, 0.15),
          color: palette.foreground,
        },
        ".cm-completionDetail": {
          color: palette.muted,
        },
        ".cm-lint-marker-error": {
          content: errorMarker,
        },
        ".cm-lint-marker-warning": {
          content: warningMarker,
        },
        ".cm-lint-marker-info": {
          content: infoMarker,
        },
        ".cm-diagnostic-error": {
          borderLeftColor: palette.accent,
        },
        ".cm-diagnostic-warning": {
          borderLeftColor: palette.string,
        },
        ".cm-panels": {
          backgroundColor: palette.surface,
          color: palette.foreground,
        },
        ".cm-gutter-lint .cm-gutterElement.cm-code-action-line": {
          position: "relative",
        },
        ".cm-gutter-lint .cm-gutterElement.cm-code-action-line .cm-lint-marker":
          {
            visibility: "hidden",
          },
        ".cm-gutter-lint .cm-gutterElement.cm-code-action-line::after": {
          content: '""',
          position: "absolute",
          top: "50%",
          right: "0.2em",
          width: "1em",
          height: "1em",
          backgroundImage: bulbMarker,
          backgroundRepeat: "no-repeat",
          backgroundSize: "contain",
          cursor: "pointer",
          transform: "translateY(-50%)",
        },
        ".cm-panel.cm-search": {
          padding: "6px 8px",
        },
        ".cm-panels .cm-textfield": {
          backgroundColor: palette.background,
          color: palette.foreground,
          border: `1px solid ${palette.border}`,
          borderRadius: "4px",
          padding: "3px 6px",
          outline: "none",
        },
        ".cm-panels .cm-textfield:focus": {
          borderColor: palette.accent,
        },
        ".cm-panels .cm-button": {
          backgroundImage: "none",
          backgroundColor: palette.background,
          color: palette.foreground,
          border: `1px solid ${palette.border}`,
          borderRadius: "4px",
          padding: "3px 8px",
          cursor: "pointer",
        },
        ".cm-panels input[type=checkbox]": {
          accentColor: palette.accent,
        },
        ".cm-foldPlaceholder": {
          backgroundColor: palette.surface,
          color: palette.muted,
          borderColor: palette.border,
        },
      },
      { dark: mode === "dark" },
    ),
    // Vim mode renders its own cursor with a hardcoded color at highest
    // precedence, so override it at the same precedence after the vim theme.
    Prec.highest(
      EditorView.theme(
        {
          "& .cm-scroller .cm-fat-cursor": {
            backgroundColor: palette.accent,
          },
          "&:not(.cm-focused) .cm-scroller .cm-fat-cursor": {
            backgroundColor: "transparent",
            outlineColor: palette.accent,
          },
        },
        { dark: mode === "dark" },
      ),
    ),
    syntaxHighlighting(createHighlightStyle(mode)),
  ];
}

export { createEditorTheme };

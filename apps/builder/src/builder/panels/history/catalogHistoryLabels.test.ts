import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { translations } from "../../../i18n/translations";
import {
  CATALOG_HISTORY_LABEL_KEYS,
  catalogHistoryEntryView,
} from "./catalogHistoryLabels";

const lookup = (locale: keyof typeof translations, key: string): unknown =>
  key
    .split(".")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      translations[locale],
    );

const BUILDER = join(__dirname, "../..");
const COMMANDS = join(
  BUILDER,
  "../../../../packages/shared/src/catalog/commands",
);
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? entry.name === "__tests__"
        ? []
        : sources(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );
/** Calls whose object argument has a `label` that is not a history label. */
const NOT_A_COMMAND = /(^|\.)push$/;
/** Helpers that take the label as a string argument. */
const LABEL_ARGUMENT =
  /^(runAll|sequence|composeCommands|catalogInteractionsCommand)$/;

/** The labels written in the code that builds commands: label → where. */
function commandLabels(): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of [...sources(BUILDER), ...sources(COMMANDS)]) {
    const text = readFileSync(file, "utf8");
    if (!/\blabel\b|runAll|sequence\(|Commands?\(/.test(text)) continue;
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    const literals = (node: ts.Expression): string[] =>
      ts.isStringLiteralLike(node)
        ? [node.text]
        : ts.isParenthesizedExpression(node)
          ? literals(node.expression)
          : ts.isConditionalExpression(node)
            ? [...literals(node.whenTrue), ...literals(node.whenFalse)]
            : ts.isBinaryExpression(node)
              ? literals(node.right)
              : [];
    const add = (node: ts.Expression) => {
      for (const label of literals(node))
        if (/^[A-Z][A-Za-z]/.test(label))
          found.set(
            label,
            `${basename(file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`,
          );
    };
    const visit = (node: ts.Node) => {
      if (ts.isObjectLiteralExpression(node)) {
        const properties = new Map(
          node.properties.map((p) => [
            p.name && ts.isIdentifier(p.name) ? p.name.text : "",
            p,
          ]),
        );
        const label = properties.get("label");
        let parent: ts.Node = node.parent;
        while (ts.isAsExpression(parent)) parent = parent.parent;
        const command =
          properties.has("ops") ||
          (ts.isCallExpression(parent) &&
            !NOT_A_COMMAND.test(parent.expression.getText(source)) &&
            ["id", "target", "targets", "newId", "puts", "ownerId"].some(
              (name) => properties.has(name),
            ));
        if (command && label && ts.isPropertyAssignment(label))
          add(label.initializer);
      }
      // `const label = "…"` · `label = on ? "…" : "…"` beside the plan that returns it.
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.name.text === "label" &&
        node.initializer &&
        /\.ts$/.test(file) &&
        /catalogRuntime|catalog\/commands/.test(file)
      )
        add(node.initializer);
      if (
        ts.isCallExpression(node) &&
        LABEL_ARGUMENT.test(node.expression.getText(source))
      )
        for (const argument of node.arguments)
          if (!ts.isObjectLiteralExpression(argument)) add(argument);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

describe("ADR-248 Phase 4e catalog History labels", () => {
  it("every catalog label key has a Korean and an English text", () => {
    for (const key of CATALOG_HISTORY_LABEL_KEYS)
      for (const locale of Object.keys(
        translations,
      ) as (keyof typeof translations)[])
        expect([locale, key, typeof lookup(locale, key)]).toEqual([
          locale,
          key,
          "string",
        ]);
  });

  // Every label a command can carry is a History entry a user sees; one missing from the table shows
  // in English with the edit icon (2026-10-18: Swap · Push · Reset override … · 2026-12-28: 86 labels
  // written as `{ label: "…", ops }` or passed to a command, which the old `label ?? "…"` scan missed).
  it("every label the commands carry is localized", () => {
    const t = (key: string) => key;
    const labels = commandLabels();
    expect(labels.size).toBeGreaterThan(150);
    const unlocalized = [...labels].filter(
      ([label]) => catalogHistoryEntryView(label, t).text === label,
    );
    expect(unlocalized.map(([label, at]) => `${label} ← ${at}`)).toEqual([]);
  });

  it("localizes known and AI labels; an unknown label (a data change) stays as written", () => {
    const t = (key: string, params?: Record<string, string | number>) =>
      `${key}${params ? JSON.stringify(params) : ""}`;
    expect(catalogHistoryEntryView("Padding", t).text).toBe(
      "history.labels.padding",
    );
    expect(catalogHistoryEntryView("Move variable to page", t).text).toBe(
      "history.labels.moveVariableToPage",
    );
    expect(catalogHistoryEntryView("AI: add Button", t).text).toBe(
      'history.labels.aiAdd{"type":"Button"}',
    );
    expect(catalogHistoryEntryView("AI batch (3)", t).text).toBe(
      'history.labels.aiBatch{"count":3}',
    );
    expect(catalogHistoryEntryView("셀 편집", t).text).toBe("셀 편집");
    expect(catalogHistoryEntryView("Delete", t).Icon).not.toBe(
      catalogHistoryEntryView("Padding", t).Icon,
    );
  });
});

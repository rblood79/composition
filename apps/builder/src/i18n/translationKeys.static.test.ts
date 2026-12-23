import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { localizedStrings } from "./translations";

const SRC = resolve(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === "__tests__" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

/**
 * 파일이 쓰는 `t` 가 붙이는 앞자리. 파일 안에서 따로 만든 `t` (원문을 대신 보이는 감싼 함수) 와 인자로
 * 받은 `t` 는 여기서 앞자리를 알 수 없어 `null` — 대상에서 뺀다.
 */
function keyPrefix(text: string): string | null {
  const bound = (hook: string) =>
    new RegExp(`\\{[^{}]*\\bt\\b(?!\\s*:)[^{}]*\\}\\s*=\\s*${hook}\\(`).test(
      text,
    );
  if (/\bconst t = /.test(text)) return null;
  if (bound("useDataTableI18n")) return "datatable.";
  return bound("useI18n") ? "" : null;
}

/** `t("a.b")` · `i18n.t("a.b")` 로 직접 적은 키 (변수 · 템플릿으로 만든 키는 대상이 아니다). */
function literalKeys(path: string): { key: string; at: string }[] {
  const text = readFileSync(path, "utf8");
  if (!/\bt\(/.test(text)) return [];
  const prefix = keyPrefix(text);
  const source = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found: { key: string; at: string }[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const calledPrefix =
        ts.isIdentifier(callee) && callee.text === "t"
          ? prefix
          : ts.isPropertyAccessExpression(callee) && callee.name.text === "t"
            ? ""
            : null;
      const [key] = node.arguments;
      if (calledPrefix !== null && key && ts.isStringLiteralLike(key)) {
        const { line } = source.getLineAndCharacterOfPosition(key.getStart());
        found.push({
          key: calledPrefix + key.text,
          at: `${relative(SRC, path)}:${line + 1}`,
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("t() 에 적은 번역 키", () => {
  const used = sourceFiles(SRC).flatMap(literalKeys);

  it("소스에서 키를 찾는다", () => {
    expect(used.length).toBeGreaterThan(100);
  });

  // 없는 키는 오류 없이 키 문자열 그대로 화면에 나온다 (팔레트 툴팁 `common.addElement`).
  it.each(["en-US", "ko-KR"] as const)("%s 에 모두 있다", (locale) => {
    const missing = used
      .filter(({ key }) => !(key in localizedStrings[locale]))
      .map(({ key, at }) => `${at} ${key}`);
    expect(missing).toEqual([]);
  });
});

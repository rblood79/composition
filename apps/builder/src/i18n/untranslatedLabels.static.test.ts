/**
 * 번역 키가 없는 영어 라벨을 막는다 — 한국어 화면에 영어가 섞이는 자리.
 *
 * Why (2026-12-28): 패널은 라벨을 영어로 두고 `semanticLabelKeys` 로 번역하는데, 표에 없는 라벨은 오류 없이
 * 영어 그대로 나온다. 선택지 표 22개와 작업 내역 라벨 86개가 그렇게 남아 있었다.
 *
 * 보는 자리 둘: (1) 선택지 · 버튼 표의 `{ value | id | key, label: "…" }` (2) 사람이 읽는 JSX 속성에 바로 적은
 * 영어. 작업 내역 라벨은 `panels/history/catalogHistoryLabels.test.ts` 가 본다.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { semanticLabelKeys } from "./labels";

const BUILDER = join(__dirname, "../builder");

/** 번역하지 않는 말 — 고유명사 · 형식 이름 · 코드로 적는 값. */
const AS_WRITTEN = new Set([
  // 서체 · 제품 · 표준
  "Adobe Clean Spectrum",
  "Inter",
  "System Sans",
  "Monospace",
  "Anthropic",
  "OpenID Connect",
  "SAML 2.0",
  // 형식 · 프로토콜
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "JSON",
  "HEX",
  "RGBA",
  "CSS",
  "If-Match",
  // 크기 단계 · 키 이름
  "XS",
  "XL",
  "Ctrl",
  "Alt",
  "Shift",
  // 값 그대로 (문서 · 코드에 적히는 글자)
  "true",
  "false",
  "auto-fit",
]);
/** 받는 쪽이 다른 표로 번역하는 라벨 — 파일과 사유. */
const TRANSLATED_ELSEWHERE: Array<[RegExp, string]> = [
  [/panels\/properties\/(Chart|chart|useChart)/, "chartTerms (`chartTerm`)"],
  [
    /presetDefinitions\.ts$/,
    "`editor.layoutPresets.*` · `layoutPresetCategory.*`",
  ],
  [
    /catalogOverlaySpecimens\.ts$/,
    "셰이더를 미리 만드는 표본 — 화면에 나오지 않는다",
  ],
  [/localSuggestions\.ts$/, "한 · 영 문구 쌍을 함께 가진다"],
  [/catalogRuntime\//, "작업 내역 라벨 — catalogHistoryLabels.test.ts"],
];

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? entry.name === "__tests__"
        ? []
        : files(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );
const untranslated = (label: string) =>
  /[A-Za-z]{2}/.test(label) &&
  !(label in semanticLabelKeys) &&
  !AS_WRITTEN.has(label);
/** 번역 키가 곁에 있는 표 (`labelKey` · `i18nKey`) 의 `label` 은 폴백이다. */
const KEYED = new Set(["labelKey", "i18nKey"]);
const ATTRIBUTE =
  /^(aria-label|aria-description|label|title|tooltip|description|presetAriaLabel)$/;

const nameOf = (name: ts.PropertyName) =>
  ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : "";

function scan(text: string, file: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const options: string[] = [];
  const attributes: string[] = [];
  const at = (node: ts.Node) =>
    `${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;
  /** 화면에 바로 가는 영어 — `t(…) ?? "…"` 의 폴백과 `i18n ? … : "…"` 의 뒤는 Provider 밖 렌더용이다. */
  const raw = (node: ts.Expression | undefined): string[] => {
    if (!node) return [];
    if (ts.isStringLiteralLike(node))
      return untranslated(node.text) && /^[A-Z]/.test(node.text)
        ? [node.text]
        : [];
    if (ts.isTemplateExpression(node)) {
      const words = [node.head, ...node.templateSpans.map((s) => s.literal)]
        .map((part) => part.text)
        .join(" ");
      // (`auto` 는 CSS 값이다.)
      return /[A-Za-z]{3}/.test(words.replace(/\bauto\b/g, ""))
        ? [node.getText(source)]
        : [];
    }
    if (ts.isConditionalExpression(node))
      return /i18n|localeText|\bt\b/.test(node.condition.getText(source))
        ? raw(node.whenTrue)
        : [...raw(node.whenTrue), ...raw(node.whenFalse)];
    return [];
  };
  const visit = (node: ts.Node) => {
    // (명령에 넘기는 객체의 `label` 은 작업 내역 이름이다.)
    if (
      ts.isObjectLiteralExpression(node) &&
      !ts.isCallExpression(node.parent) &&
      !ts.isAsExpression(node.parent)
    ) {
      const names = new Set(
        node.properties.map((p) => p.name && nameOf(p.name)),
      );
      const label = node.properties.find(
        (p): p is ts.PropertyAssignment =>
          ts.isPropertyAssignment(p) && nameOf(p.name) === "label",
      )?.initializer;
      if (
        label &&
        ts.isStringLiteralLike(label) &&
        ["value", "id", "key", "kind"].some((name) => names.has(name)) &&
        ![...KEYED].some((name) => names.has(name)) &&
        untranslated(label.text)
      )
        options.push(`${label.text} ← ${at(node)}`);
    }
    if (
      ts.isJsxAttribute(node) &&
      ATTRIBUTE.test(node.name.getText(source)) &&
      node.initializer
    ) {
      const value = ts.isJsxExpression(node.initializer)
        ? node.initializer.expression
        : (node.initializer as ts.StringLiteral);
      for (const text of raw(value)) attributes.push(`${text} ← ${at(node)}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { options, attributes };
}

describe("번역 키가 없는 영어 라벨", () => {
  it("검사가 두 자리를 다 잡고, 폴백은 지나친다", () => {
    expect(
      scan(
        `const A = [{ value: "x", label: "Nobody Translates" }, { id: "y", label: "Keyed Text", labelKey: "k" }];
         const b = <i aria-label={\`Remove \${name}\`} title={t("k") ?? \`Remove \${name}\`} label={i18n ? t("k") : "Plain Text"} />;`,
        "a.tsx",
      ),
    ).toEqual({
      options: ["Nobody Translates ← a.tsx:1"],
      attributes: ["`Remove ${name}` ← a.tsx:2"],
    });
  });

  const found = files(BUILDER)
    .map((path) => [relative(BUILDER, path), path] as const)
    .filter(([file]) => !TRANSLATED_ELSEWHERE.some(([re]) => re.test(file)))
    .map(([file, path]) => scan(readFileSync(path, "utf8"), file));

  it("선택지 표의 라벨이 전부 번역 표에 있다", () => {
    expect(found.flatMap((entry) => entry.options)).toEqual([]);
  });

  it("JSX 속성에 번역 없는 영어를 바로 적지 않는다", () => {
    expect(found.flatMap((entry) => entry.attributes)).toEqual([]);
  });
});

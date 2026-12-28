/**
 * 빌더 chrome 의 값이 토큰을 거치는지 — 없는 변수 · 테마를 따르지 않는 색을 막는다.
 *
 * Why (2026-12-28): 화면이 틀렸던 자리의 원인이 둘이었다.
 * - 선언이 없는 변수: `var(--field-placeholder)` 는 무효라 안내 문구가 입력값과 같은 색이 됐고,
 *   `var(--scrollbar-thumb, rgba(0, 0, 0, .25))` 는 늘 폴백이라 dark 에서 손잡이가 안 보였다.
 * - 팔레트 · 리터럴 색: `--color-error-100` · `#171717` 은 dark 에서도 light 값이라 대비가 무너졌다.
 */
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import postcss, { type Rule } from "postcss";
import { describe, expect, it } from "vitest";
import { PANEL_MIN_WIDTH } from "../../layout/panelWidth";
import { cssOfHtmlEntry, REPO } from "./cssEntryGraph";

const BUILDER = join(REPO, "apps/builder/src/builder");
const requireFromBuilder = createRequire(
  join(REPO, "apps/builder/package.json"),
);

const files = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? e.name === "__tests__"
        ? []
        : files(join(dir, e.name), ext)
      : ext.test(e.name) && !/\.test\.tsx?$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );
const CSS = files(BUILDER, /\.css$/);
const TS = files(BUILDER, /\.tsx?$/);
const at = (file: string, line: number | undefined) =>
  `${relative(BUILDER, file)}:${line}`;

/** CSS 의 (선언 이름 · 값 · 선택자 · 줄) — 주석은 빠진다. */
function declarations(file: string) {
  const out: Array<{
    prop: string;
    value: string;
    selector: string;
    line?: number;
  }> = [];
  const root = postcss.parse(readFileSync(file, "utf8"), { from: file });
  root.walkDecls((d) => {
    out.push({
      prop: d.prop,
      value: d.value,
      selector: d.parent?.type === "rule" ? (d.parent as Rule).selector : "",
      line: d.source?.start?.line,
    });
  });
  return out;
}

describe("빌더 CSS 변수는 빌더 문서에 선언돼 있다", () => {
  /** RAC 가 요소 inline 으로 싣는 변수. */
  const FROM_RAC = new Set(["--trigger-width"]);
  /** 폴백이 정본인 선택 변수 — 위젯 사본 · 그림자 토큰이 사용자 시트에서 가져온 훅 (폴백 없이 읽으면 안 된다). */
  const OPTIONAL =
    /^--(btn-(border|cursor|transition)|label-(color|font-weight|line-height)|indicator-color|switch-gap|container-bg|accent-content|catalog-press-(width|height)|button-color-(hover|pressed)|(inset-)?box-shadow-(xs|sm|md|lg)|filter-drop-shadow-(sm|md))$/;

  const declared = new Set<string>(FROM_RAC);
  for (const file of cssOfHtmlEntry(join(REPO, "apps/builder/index.html"))) {
    const path = file.startsWith("external:")
      ? join(
          requireFromBuilder.resolve(`${file.slice(9)}/package.json`),
          "../theme.css",
        )
      : join(REPO, file);
    for (const d of declarations(path))
      if (d.prop.startsWith("--")) declared.add(d.prop);
  }
  // 컴포넌트가 inline style · setProperty 로 싣는 변수
  for (const file of TS)
    for (const m of readFileSync(file, "utf8").matchAll(
      /["'`](--[\w-]+)["'`]\s*(?:\]|\)|as\b|,|:)/g,
    ))
      declared.add(m[1]!);

  it("선언을 찾았다 (해석 실패로 거짓 통과하지 않게)", () => {
    expect(declared.has("--fg-muted")).toBe(true);
    expect(declared.has("--font-weight-semibold")).toBe(true);
  });

  it("var(--x) 가 전부 선언돼 있다", () => {
    const missing: string[] = [];
    const check = (file: string, line: number | undefined, value: string) => {
      for (const m of value.matchAll(
        /var\(\s*(--[\w-]+)(?!\$\{|[\w-])\s*(,)?/g,
      )) {
        if (declared.has(m[1]!) || (m[2] && OPTIONAL.test(m[1]!))) continue;
        missing.push(`${m[1]} ← ${at(file, line)}`);
      }
    };
    for (const file of CSS)
      for (const d of declarations(file)) check(file, d.line, d.value);
    for (const file of files(BUILDER, /\.tsx$/))
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((text, i) => {
          if (!/^\s*(\*|\/\/|\/\*)/.test(text)) check(file, i + 1, text);
        });
    expect(missing).toEqual([]);
  });
});

describe("빌더 CSS 의 색은 시맨틱 토큰이다", () => {
  /** 팔레트 · 리터럴이 그 자리의 정본인 선언 — 사유 필수. */
  const ALLOWED: Array<[RegExp, RegExp, string]> = [
    [/builder-shadow-tokens\.css$/, /./, "그림자 토큰의 정의"],
    [/transparency\.css$/, /./, "투명 표시 체크무늬"],
    [/./, /mask/, "mask 의 알파 — 색이 아니다"],
    [/FillLayerRow\.css$/, /^background/, "색상환 (gradient 견본)"],
    [/ColorCell\.css$/, /^(color|filter)$/, "사용자 색 위의 표시"],
    [/ColorPickerPanel\.css$/, /^box-shadow$/, "사용자 색 위의 손잡이"],
    [/SpacingInlineInput\.css$/, /./, "캔버스 간격 표시 색 (Skia 와 같은 값)"],
  ];
  /**
   * 어디서도 쓰지 않는 class 의 규칙 — 지울 후보라 색을 옮기지 않았다. 다시 쓰이면 아래 검사가 실패한다:
   * 그때 시맨틱 토큰으로 바꾸고 여기서 뺀다.
   */
  const UNUSED_CLASSES = [
    "source-dot",
    "level-badge",
    "error-banner",
    "delete-row-btn",
    "workspace-zoom-controls",
  ];
  /** class 는 쓰이지만 그 변형 · 상태가 쓰이지 않는 규칙. */
  const UNUSED_VARIANTS =
    /\.list-item-(?:badge|run)\.(?:mock|live|global|GET|POST|PUT|DELETE|api|error)\b|\.list-item\[data-empty\] \.list-item-meta/;
  const LITERAL =
    /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]|(?<![\w-])(?:white|black)(?![\w-])/i;
  const PALETTE =
    /var\(\s*--color-(?:primary|secondary|error|success|warning|info|red|orange|amber|yellow|green|blue|purple|pink|gray|zinc|neutral|slate)-\d+/;

  it("색 리터럴 · 원시 팔레트가 없다", () => {
    const hits: string[] = [];
    for (const file of CSS)
      for (const d of declarations(file)) {
        // data URL 안의 SVG 색은 문서 색이 아니다
        // 토큰을 검정과 섞어 한 단 어둡게 하는 것은 토큰에서 파생된 값이다
        const value = d.value
          .replace(/url\([^)]*\)/g, "")
          .replace(/%,\s*black\s*\)/g, "%)");
        if (!LITERAL.test(value) && !PALETTE.test(value)) continue;
        if (ALLOWED.some(([f, p]) => f.test(file) && p.test(d.prop))) continue;
        if (
          UNUSED_CLASSES.some((name) => d.selector.includes(`.${name}`)) ||
          UNUSED_VARIANTS.test(d.selector)
        )
          continue;
        hits.push(`${at(file, d.line)} ${d.prop}: ${d.value.slice(0, 60)}`);
      }
    expect(hits).toEqual([]);
  });

  it("쓰지 않는 class 로 둔 것은 정말 쓰이지 않는다", () => {
    const source = TS.map((file) => readFileSync(file, "utf8")).join("\n");
    expect(
      UNUSED_CLASSES.filter((name) =>
        new RegExp(`["'\`\\s]${name}["'\`\\s]`).test(source),
      ),
    ).toEqual([]);
  });

  // (패널 Input 은 `border: none` — `border-color` 만 주면 오류가 보이지 않는다. 테두리는 상자가 그린다.)
  it("입력 오류는 상자의 테두리로 보인다", () => {
    const invalid = CSS.flatMap(declarations).filter((d) =>
      /\.react-aria-(?:Input|control)\b.*(?:aria-invalid|data-invalid)/s.test(
        d.selector,
      ),
    );
    expect(invalid.map((d) => `${d.prop}: ${d.value}`)).toEqual([
      "outline: 1px solid var(--negative)",
      "outline-offset: -1px",
    ]);
  });

  it("공용 아이콘 색은 글자색을 따른다", () => {
    const constants = [
      join(REPO, "apps/builder/src/utils/ui/uiConstants.ts"),
      join(BUILDER, "panels/navigator/tree/helpers.ts"),
    ].flatMap((file) => [
      ...readFileSync(file, "utf8").matchAll(/^\s*color:\s*["']([^"']+)["']/gm),
    ]);
    expect(constants.map((m) => m[1])).toEqual([
      "currentColor",
      "currentColor",
      "currentColor",
      "currentColor",
    ]);
  });
});

describe("빌더 CSS 의 글자 굵기 · 여백은 토큰이다", () => {
  it("font-weight 에 숫자가 없다", () => {
    expect(
      CSS.flatMap((file) =>
        declarations(file)
          .filter((d) => d.prop === "font-weight" && /^\d/.test(d.value))
          .map((d) => `${at(file, d.line)} ${d.value}`),
      ),
    ).toEqual([]);
  });

  // 단에 없는 값 (6 · 10 …) 과 단이 섞인 줄은 그대로 둔다 — 값이 바뀌므로 디자인 결정이다.
  it("모든 값이 여백 단과 같은 padding · margin · gap 은 --spacing-* 로 쓴다", () => {
    /** 캔버스 위 표시 — Skia · JS 기하와 짝인 px. */
    const OVER_CANVAS =
      /(SpacingInlineInput|CatalogGridTrackLayer|PageHeaderLayer|CatalogTargetPickOverlay)\.css$/;
    const SPACE = /^(?:padding|margin)(?:-[a-z]+){0,2}$|^(?:row-|column-)?gap$/;
    const STEP = new Set(["2px", "4px", "8px", "12px", "16px", "24px", "40px"]);
    const hits = CSS.filter((file) => !OVER_CANVAS.test(file)).flatMap((file) =>
      declarations(file)
        .filter((d) => {
          if (!SPACE.test(d.prop) || /calc|\(.*\dpx/.test(d.value))
            return false;
          const px = d.value.split(/\s+/).filter((v) => /^[1-9]\d*px$/.test(v));
          return px.length > 0 && px.every((v) => STEP.has(v));
        })
        .map((d) => `${at(file, d.line)} ${d.prop}: ${d.value}`),
    );
    expect(hits).toEqual([]);
  });

  it("패널 팝오버 폭은 패널의 최소 폭이다 (TS · CSS 두 자리)", () => {
    const theme = join(
      REPO,
      "packages/shared/src/components/styles/theme/builder-system.css",
    );
    expect(
      declarations(theme).find((d) => d.prop === "--field-popover-width")
        ?.value,
    ).toBe(`${PANEL_MIN_WIDTH}px`);
  });
});

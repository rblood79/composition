/**
 * ADR-295 G4 — D3 값 = S2 1.8.1 설치본 (breakdown Phase 3 · 3b).
 *
 * oracle 은 `fixtures/adr295-s2-oracle.json` — `apps/builder/scripts/adr295-s2-token-extract.mjs` 가 설치본
 * style macro 와 probe 페이지 (Playwright desktop · touch computed) 에서 뽑은 값이다 (손 편집 금지). 저장소
 * 토큰 표 · 상수 · rule 이 그 값과 같아야 한다. S2 를 올려 값이 갈리면 FAIL 이 정상 — 추출기를 다시 돌려
 * fixture 를 바꾸고 G2 를 다시 잰다.
 *
 * (b) 활성 테마 최종 snapshot 의 radius (preset 배율 · 델타 · reset) 는 `resolveThemeSnapshot.test.ts`
 * 「ADR-295 R9」 가 같은 표 (`RADIUS_BASE_PX` = rendering `radius`) 로 검사한다 — 여기서는 그 표가 S2 와 같은지.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  borderWidth,
  parseRuleLengthRef,
  parseRuleLengthTerms,
  radius,
  resolveToken,
  ruleSizeLengthRef,
  S2_BAR_MIN_WIDTH,
  S2_CONTROL_HEIGHT,
  S2_CONTROL_HEIGHT_SM,
  S2_DEVICE,
  S2_FIELD_BUTTON_SIZE,
  S2_FONT_RATIO,
  S2_FONT_SIZE_BASE,
  S2_ICON_SIZE,
  s2FontSize,
  s2LineHeight,
  s2SizeTokens,
  s2TypographyTokens,
  spacing,
  S2_SPACING_SCALE,
  TYPOGRAPHY_STEPS,
  type TokenRef,
  COLOR_ALIASES,
  darkColors,
  lightColors,
  S2_STATIC_OVERLAY_ALPHA,
  controlRadiusToken,
  CONTROL_RADIUS_KEYS,
} from "@composition/rendering";
import { COMPONENT_RULES_TABLE } from "../../../../../../packages/shared/src/catalog/generated/componentRulesTable";
import { CATALOG_SKELETON_LOOK } from "../../../../../../packages/shared/src/catalog/rule/skeletonLook";
import {
  catalogFieldBoxStyle,
  catalogFieldBoxWidth,
} from "../../../../../../packages/shared/src/catalog/runtime/fieldPrefix";
import { evaluateConditionTree } from "../../../../../../packages/shared/src/catalog/rule/conditionTree";
import { manualBoxRule } from "../../../../../../packages/shared/src/catalog/document/manualBoxRules";
import {
  CATALOG_SLIDER_THICK_TRACK,
  catalogTreeChevronBox,
} from "../../../../../../packages/shared/src/catalog/runtime/presence";
import {
  CATALOG_COLOR_WHEEL_TRACK,
  catalogColorWheelDiameter,
} from "../../../../../../packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox";
import {
  CATALOG_SIZE_PASS_THROUGH,
  CATALOG_SIZE_PROPAGATION,
} from "../../../../../../packages/shared/src/catalog/document/sizePropagation";
import oracle from "./fixtures/adr295-s2-oracle.json";
import { CATALOG_SELECTION_PART_PADDING_END } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";

const SIZES = ["XS", "S", "M", "L", "XL"] as const;
const rem = (css: string) => Number(/([\d.]+)rem/.exec(css)![1]) * 16;

/** 저장소 글자 이름 → S2 단계 이름 (본문 = ui, 제목 = heading — 사용자 결정 3). */
const FONT_NAME: Readonly<Record<string, string>> = {
  "text-2xs": "ui-xs",
  "text-xs": "ui-sm",
  "text-sm": "ui",
  "text-base": "ui-lg",
  "text-lg": "ui-xl",
  "text-xl": "ui-2xl",
  "text-2xl": "ui-3xl",
  "text-heading-xs": "heading-xs",
  "text-heading-sm": "heading-sm",
  "text-heading-md": "heading",
  "text-heading-lg": "heading-lg",
  "text-heading-xl": "heading-xl",
  "text-heading-2xl": "heading-2xl",
  "text-heading-3xl": "heading-3xl",
};

describe("ADR-295 G4 (a) — 토큰 표 · 상수 = S2 설치본", () => {
  const t = oracle.tokens;

  it("설치본 버전", () => {
    expect(t.s2Version).toBe("1.8.2");
  });

  it("radius: sm · md (S2 default) · lg · xl · full", () => {
    expect({
      sm: radius.sm,
      md: radius.md,
      lg: radius.lg,
      xl: radius.xl,
      full: radius.full,
    }).toEqual({
      sm: t.radius.sm,
      md: t.radius.default,
      lg: t.radius.lg,
      xl: t.radius.xl,
      full: t.radius.full,
    });
  });

  it("border 폭: none 0 · thin 1 · thick 2", () => {
    expect([borderWidth.none, borderWidth.thin, borderWidth.thick]).toEqual([
      t.borderWidth["0"],
      t.borderWidth["1"],
      t.borderWidth["2"],
    ]);
  });

  it("spacing 값은 S2 spacing 단에 있다", () => {
    for (const px of Object.values(spacing)) expect(t.spacing).toContain(px);
  });

  // Phase 3d 판정: `{spacing.*}` (resolveToken · Library Spacing 카드) 와 DOM `--spacing-*` (패널 preset ·
  // 수동 시트) 는 한 표 — 그 전 md 이상이 16 · 24 · 32 · 48 ↔ 12 · 16 · 24 · 32 로 갈려 있었다.
  it("spacing 한 표 — `{spacing.*}` = shared-tokens.css `--spacing-*`", () => {
    const css = readFileSync(
      resolve(
        __dirname,
        "../../../../../../packages/shared/src/components/styles/theme/shared-tokens.css",
      ),
      "utf8",
    );
    const declared = Object.fromEntries(
      [...css.matchAll(/--spacing-([0-9a-z]+):\s*([\d.]+)rem;/g)].map(
        ([, name, value]) => [name, Number(value) * 16],
      ),
    );
    for (const [name, px] of Object.entries(spacing))
      expect([name, declared[name]]).toEqual([name, px]);
    // CSS 에만 있는 이름은 S2 단 밖의 chrome 값 (`3xs` 1px) 뿐이다.
    expect(Object.keys(declared).filter((name) => !(name in spacing))).toEqual([
      "3xs",
    ]);
  });

  it("S2 spacing 단 — rule 리터럴 분류의 고정 값 단 = 설치본 `generateSpacing`", () => {
    expect(S2_SPACING_SCALE).toEqual(t.spacing);
  });

  it("기기 두 벌 (scale · 기본 글자)", () => {
    expect(S2_DEVICE).toEqual({
      desktop: {
        scale: t.scale.desktop.scale,
        fontBase: t.scale.desktop.fontBase,
      },
      touch: { scale: t.scale.touch.scale, fontBase: t.scale.touch.fontBase },
    });
    expect(S2_FONT_SIZE_BASE).toBe(t.scale.desktop.fontBase);
    expect(S2_FONT_RATIO).toBe(t.font.ratio);
  });

  it("글자 단계 · 행간 식 — 두 벌 모두 설치본 표와 같다", () => {
    for (const [name, s2] of Object.entries(FONT_NAME)) {
      const step = TYPOGRAPHY_STEPS[name as keyof typeof TYPOGRAPHY_STEPS];
      const row = t.fontTable[s2 as keyof typeof t.fontTable];
      expect(step, name).toBe(row.step);
      for (const device of ["desktop", "touch"] as const) {
        const fontSize = s2FontSize(step, S2_DEVICE[device].fontBase);
        expect([fontSize, s2LineHeight(fontSize)], `${name} ${device}`).toEqual(
          [row[device].fontSize, row[device].lineHeight],
        );
      }
    }
  });

  it("control 높이 5단 (`controlSize`) — `{size.height.<S>}` 두 벌", () => {
    expect(S2_CONTROL_HEIGHT).toEqual(t.controlSize.md);
    for (const device of ["desktop", "touch"] as const) {
      const map = s2SizeTokens(S2_DEVICE[device].scale);
      for (const size of SIZES)
        expect(map[`height.${size}`]).toBe(
          t.controlSize.md[size] * S2_DEVICE[device].scale,
        );
    }
  });

  it("작은 control · field 버튼 · 막대 최소 폭 — `{size.height-sm | field-button | bar}` 두 벌 (3c-2)", () => {
    expect(S2_CONTROL_HEIGHT_SM).toEqual(t.controlSize.sm);
    // XS 는 S2 에 없다 (S2_FIELD_BUTTON_SIZE 의 머리말 — XS field 여백 3).
    const { XS: _xs, ...fieldButton } = S2_FIELD_BUTTON_SIZE;
    expect(fieldButton).toEqual(t.fieldButton);
    expect(S2_BAR_MIN_WIDTH).toBe(t.barMinWidth);
    for (const device of ["desktop", "touch"] as const) {
      const { scale } = S2_DEVICE[device];
      const map = s2SizeTokens(scale);
      for (const [size, px] of Object.entries(t.controlSize.sm))
        expect(map[`height-sm.${size}`]).toBe(px * scale);
      for (const [size, px] of Object.entries(S2_FIELD_BUTTON_SIZE))
        expect(map[`field-button.${size}`]).toBe(px * scale);
      expect(map["bar.min-width"]).toBe(t.barMinWidth * scale);
    }
  });

  it("아이콘 5단 (`iconStyle`) — `{size.icon.<S>}` 두 벌", () => {
    for (const size of SIZES) {
      expect(S2_ICON_SIZE[size]).toBe(rem(t.iconStyleSize[size][0]!));
      for (const device of ["desktop", "touch"] as const)
        expect(s2SizeTokens(S2_DEVICE[device].scale)[`icon.${size}`]).toBe(
          S2_ICON_SIZE[size] * S2_DEVICE[device].scale,
        );
    }
  });
});

describe("ADR-295 G4 (c) — 컴포넌트 값 = S2 computed", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    { sizes: Record<string, Record<string, unknown>> }
  >;
  const table = oracle.componentTable as unknown as Record<
    string,
    Record<string, Record<"desktop" | "touch", Record<string, number>>>
  >;
  const icons = oracle.iconTable as unknown as Record<
    string,
    Record<string, Record<"desktop" | "touch", { w: number }[]>>
  >;

  it.each([
    "TextField",
    "Select",
    "ComboBox",
    "NumberField",
    "Input",
    "TextArea",
    "ToggleButton",
    "Badge",
  ])("%s: field 모서리 S · M · L · XL = S2 control 모서리 토큰", (type) => {
    // (값은 토큰 표 — 아래 「control 모서리 토큰 표」 가 S2 와 대조한다. 테마 Radius 배율을 같이 받는다.)
    for (const size of ["S", "M", "L", "XL"] as const)
      expect(rules[type]!.sizes[size]!.borderRadius, `${type} ${size}`).toBe(
        controlRadiusToken(size),
      );
  });

  it("control 모서리 토큰 표 = S2 `controlBorderRadius` (default · sm) — 배율 전 값", () => {
    const table = radius as unknown as Record<string, number>;
    const sm = oracle.tokens.controlRadius.sm as Record<string, number>;
    const all = oracle.tokens.controlRadius.default as Record<string, number>;
    const checked: string[] = [];
    for (const [size, px] of Object.entries(all)) {
      const key = `control-${size.toLowerCase()}`;
      expect(table[key], key).toBe(px);
      checked.push(key);
    }
    // (sm 은 Checkbox 상자뿐 — Checkbox 에 XS 가 없다.)
    for (const [size, px] of Object.entries(sm)) {
      if (size === "XS") continue;
      const key = `control-sm-${size.toLowerCase()}`;
      expect(table[key], key).toBe(px);
      checked.push(key);
    }
    expect([...checked].sort()).toEqual([...CONTROL_RADIUS_KEYS].sort());
  });

  it("TextField · Picker 높이 (두 벌) = `{size.height.<S>}` 의 기기 값", () => {
    for (const family of ["TextField", "Picker", "ComboBox", "Button"])
      for (const [size, devices] of Object.entries(table[family]!))
        for (const device of ["desktop", "touch"] as const)
          expect(devices[device].height, `${family} ${size} ${device}`).toBe(
            s2SizeTokens(S2_DEVICE[device].scale)[`height.${size}`],
          );
  });

  it("Input · Button · Badge 의 minHeight 는 `{size.height.<S>}`", () => {
    for (const type of ["Input", "Button", "Badge"])
      for (const size of ["S", "M", "L", "XL"])
        expect(rules[type]!.sizes[size]!.minHeight).toBe(
          `{size.height.${size}}`,
        );
  });

  /**
   * Phase 3c — S2 control 안 아이콘은 `size: '1lh'` (그 글자의 행간 상자) · DatePicker 달력은 `1em` (글자
   * 크기) 이다. desktop 은 아이콘 단 (14 ~ 22) 과 같은 값이라 3b 의 `{size.icon}` 로도 맞았지만, 터치는 글자
   * 15 · 17 · 19 · 22 의 행간 (18 · 22 · 24 · 26) 이라 × 1.25 (20 · 22.5 · 25 · 27.5) 와 갈렸다.
   */
  it.each([
    ["Button", "ButtonIcon", "1lh"],
    ["ToggleButton", "ToggleButtonIcon", "1lh"],
    ["SearchField", "SearchField", "1lh"],
  ] as const)("%s 아이콘 = S2 %s 의 svg (두 벌 — %s)", (type, family, form) => {
    // (A SearchField's search glyph is its rule's `sf-icon` delegation — the field's own `iconSize`
    //  reached no glyph and was dropped, 2026-11-13. The DatePicker calendar is the user's
    //  12 · 14 · 16 · 18 · 20, not S2's `1em` — `drawnBoxModel.test.ts`.)
    const glyphRef = (size: string) =>
      type === "SearchField"
        ? (
            rules.SearchField as unknown as {
              structure: {
                composition: {
                  delegation: Array<{
                    prefix?: string;
                    variables?: Record<string, Record<string, string>>;
                  }>;
                };
              };
            }
          ).structure.composition.delegation
            .find((entry) => entry.prefix === "sf-icon")!
            .variables![size]!["--sf-icon-size"]!.replace(
              /^\{length\.(typography\.[\w-]+)\*1\/1\}$/,
              "{$1}",
            )
        : rules[type]!.sizes[size]!.iconSize;
    for (const [size, devices] of Object.entries(icons[family]!)) {
      const font = /^\{typography\.(text-[\w-]+)\}$/.exec(
        rules[type]!.sizes[size]!.fontSize as string,
      )![1]!;
      expect(glyphRef(size), `${type} ${size}`).toBe(
        form === "1lh"
          ? `{typography.${font}--line-height}`
          : `{typography.${font}}`,
      );
      const step = TYPOGRAPHY_STEPS[font as keyof typeof TYPOGRAPHY_STEPS];
      for (const device of ["desktop", "touch"] as const) {
        const fontSize = s2FontSize(step, S2_DEVICE[device].fontBase);
        expect(
          form === "1lh" ? s2LineHeight(fontSize) : fontSize,
          `${type} ${size} ${device}`,
        ).toBe(devices[device][0]!.w);
      }
      expect(
        resolveToken(glyphRef(size) as TokenRef),
        `${type} ${size} installed`,
      ).toBe(devices.desktop[0]!.w);
    }
  });

  it("3c-2b — toggle 표시 상자 (두 벌) · Checkbox 모서리 · Switch track 폭 = S2 computed, 막대 폭 = `bar()`", () => {
    // The rule's indicator forms (size-map token · font × em) under each device's maps = the S2
    //   probe's computed box (`componentTable` — Checkbox box · Radio ring · Switch track).
    for (const [probe, type] of [
      ["Checkbox", "Checkbox"],
      ["RadioGroup", "Radio"],
      ["Switch", "Switch"],
    ] as const)
      for (const size of ["S", "M", "L", "XL"]) {
        const rule = rules[type]!.sizes[size]!;
        const indicator = rule.indicator as {
          boxSize?: string;
          boxRadius?: string;
          trackHeight?: string;
          trackWidthEm?: number;
        };
        const side = (indicator.boxSize ?? indicator.trackHeight)!;
        expect(side, `${type} ${size}`).toBe(`{size.height-sm.${size}}`);
        const font = /^\{typography\.(text-[a-z]+)\}$/.exec(
          rule.fontSize as string,
        )![1]!;
        for (const device of ["desktop", "touch"] as const) {
          const { scale, fontBase } = S2_DEVICE[device];
          const height = s2SizeTokens(scale)[`height-sm.${size}`]!;
          const width = indicator.trackWidthEm
            ? (
                s2TypographyTokens(fontBase) as unknown as Record<
                  string,
                  number
                >
              )[font]! * indicator.trackWidthEm
            : height;
          const s2 = table[probe]![size]![device]!;
          expect(height, `${type} ${size} ${device} height`).toBeCloseTo(
            s2.height!,
            3,
          );
          // (the probe's em width is rounded by the browser — 25.98 for 26)
          expect(
            Math.abs(width - s2.width!),
            `${type} ${size} ${device} width`,
          ).toBeLessThan(0.05);
        }
        if (type === "Checkbox")
          expect(indicator.boxRadius).toBe(
            controlRadiusToken(size as "S", "sm"),
          );
      }
    for (const type of ["Meter", "ProgressBar"])
      for (const size of Object.values(rules[type]!.sizes)) {
        expect(size.minWidth, type).toBe("{size.bar.min-width}");
        expect(size.maxWidth, type).toBe(oracle.tokens.barMaxWidth);
      }
  });

  it("3c-3 — 여백 · 간격의 형 (두 벌) = S2 computed: `edge-to-text` · `pill` · `text-to-visual` · `text-to-control`, toggle · DateField 글자", () => {
    // A size block's relative form (its length ref — base token × ratio, the touch ratio on the touch set)
    //   under each device's maps, read here from the token tables (not `resolveToken`), = the S2 probe.
    const typography = (fontBase: number) =>
      s2TypographyTokens(fontBase) as unknown as Record<string, number>;
    const formPx = (
      type: string,
      size: string,
      key: string,
      device: "desktop" | "touch",
    ): number => {
      const block = rules[type]!.sizes[size]!;
      const ref = ruleSizeLengthRef(block, key);
      expect(ref, `${type} ${size} ${key} is a form`).toBeDefined();
      const parts = parseRuleLengthRef(ref!)!;
      const { scale, fontBase } = S2_DEVICE[device];
      const name = parts.base.slice(1, -1);
      const base = name.startsWith("size.")
        ? s2SizeTokens(scale)[name.slice("size.".length)]!
        : typography(fontBase)[name.slice("typography.".length)]!;
      const ratio =
        device === "touch" && parts.touch ? parts.touch.ratio : parts.ratio;
      return base * ratio;
    };
    const cases: [
      probe: string,
      type: string,
      key: string,
      s2: string,
      sizes: string[],
    ][] = [
      ["Button", "Button", "paddingX", "paddingInline", ["S", "M", "L", "XL"]],
      ["Button", "Button", "gap", "gap", ["S", "M", "L", "XL"]],
      ["Button", "Button", "iconGap", "gap", ["S", "M", "L", "XL"]],
      ["ActionButton", "ToggleButton", "paddingX", "paddingInline", [...SIZES]],
      ["ActionButton", "ToggleButton", "gap", "gap", [...SIZES]],
      [
        "TextField",
        "Input",
        "paddingX",
        "paddingInline",
        ["S", "M", "L", "XL"],
      ],
      [
        "DateField",
        "DateInput",
        "paddingX",
        "paddingInline",
        ["S", "M", "L", "XL"],
      ],
      ["TagGroup", "Tag", "paddingX", "paddingInline", ["S", "M", "L"]],
      // 3c-3b: S2 Badge = `control({shape: 'default', wrap, icon})` — edge-to-text · text-to-visual.
      ["Badge", "Badge", "paddingX", "paddingInline", ["S", "M", "L", "XL"]],
      ["Badge", "Badge", "gap", "gap", ["S", "M", "L", "XL"]],
      ["Checkbox", "Checkbox", "gap", "rootGap", ["S", "M", "L", "XL"]],
      // (Radio's label gap is S2 `text-to-control` as Checkbox's — the probe's RadioGroup `rootGap` is the
      //   group's label-to-items gap, not the radio's, so it has no row here.)
      ["Switch", "Switch", "gap", "rootGap", ["S", "M", "L", "XL"]],
    ];
    for (const [probe, type, key, s2Key, sizes] of cases)
      for (const size of sizes)
        for (const device of ["desktop", "touch"] as const) {
          const s2 = table[probe]?.[size]?.[device]?.[s2Key];
          if (typeof s2 !== "number") continue;
          // (the probe rounds its computed px to 0.01)
          expect(
            Math.abs(formPx(type, size, key, device) - s2),
            `${type} ${size} ${key} ${device}: S2 ${s2}`,
          ).toBeLessThan(0.02);
        }
    // The desktop number every reader of the table sees is the same form in the installed (desktop) maps.
    expect(rules.Button!.sizes.M!.paddingX).toBe(16);
    expect(rules.Checkbox!.sizes.S!.gap).toBeCloseTo((12 * 10) / 14, 10);
    // Checkbox · Radio · DateField write S2's font one step down (S2 ui-sm · ui · ui-lg · ui-xl).
    for (const [probe, type] of [
      ["Checkbox", "Checkbox"],
      ["RadioGroup", "Radio"],
      ["DateField", "DateField"],
    ] as const)
      for (const size of ["S", "M", "L", "XL"]) {
        const font = /^\{typography\.(text-[a-z]+)\}$/.exec(
          rules[type]!.sizes[size]!.fontSize as string,
        )![1]!;
        for (const device of ["desktop", "touch"] as const)
          expect(
            typography(S2_DEVICE[device].fontBase)[font],
            `${type} ${size} ${device} font`,
          ).toBe(table[probe]![size]![device]!.fontSize);
      }
  });

  it("3c-3b — Select 트리거 시작 여백 = S2 Picker `edge-to-text` (높이 × 3/8, 두 벌)", () => {
    const delegation = (
      COMPONENT_RULES_TABLE as unknown as Record<
        string,
        {
          structure: {
            composition: {
              delegation: {
                prefix?: string;
                variables?: Record<string, Record<string, string>>;
              }[];
            };
          };
        }
      >
    ).Select!.structure.composition.delegation.find(
      (entry) => entry.prefix === "select-btn",
    )!.variables!;
    for (const size of SIZES) {
      const css = delegation[size]!["--select-btn-pad-start"];
      expect(css, size).toBe(
        `calc(var(--catalog-token-size-height-${size}) * 3 / 8)`,
      );
      for (const device of ["desktop", "touch"] as const) {
        const s2 = table.Picker![size]?.[device]?.paddingInline;
        if (s2 === undefined) continue;
        expect(
          Math.abs(
            s2SizeTokens(S2_DEVICE[device].scale)[`height.${size}`]! * (3 / 8) -
              s2,
          ),
          `${size} ${device}: S2 ${s2}`,
        ).toBeLessThan(0.02);
      }
    }
  });

  /** field 의 기본 폭 (Fit content) = S2 `fieldInput()` `--defaultWidth`. XS 는 S2 에 없다 (사용자 결정 176). */
  it("field 기본 폭 = S2 fieldInput 의 defaultWidth", () => {
    const source = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/style-utils.ts",
      ),
      "utf8",
    );
    const block = source.slice(source.indexOf("'--defaultWidth'"));
    const s2 = (key: string) =>
      Number(new RegExp(`\\b${key}: (\\d+)`).exec(block)![1]);
    const expected = {
      XS: 176,
      S: s2("S"),
      M: s2("default"),
      L: s2("L"),
      XL: s2("XL"),
    };
    expect(expected).toEqual({ XS: 176, S: 192, M: 208, L: 224, XL: 240 });
    for (const type of [
      "TextField",
      "TextArea",
      "NumberField",
      "ComboBox",
      "SearchField",
      "ColorField",
    ])
      for (const size of ["S", "M", "L", "XL"] as const)
        expect(catalogFieldBoxWidth(size, type), `${type} ${size}`).toEqual({
          px: expected[size],
          css: `calc(var(--catalog-token-size-unit) * ${expected[size]} / 1)`,
        });
    // (Not a text field's box: the date fields · TokenField contribute their parts.)
    expect(catalogFieldBoxWidth("M", "DateField")).toBeUndefined();
  });

  /**
   * 3c-3b ② — field 안 버튼 · SearchField 글리프의 자리 (S2 설치본 식). delegation 변수의 길이 ref (`{length.…}` — 여러
   * 기준의 합) 를 두 기기 토큰 표로 푼다 (resolveToken 아님). 상자 테두리는 1 (S2 2) — S2 의 안쪽 값과 맞춘다.
   * - ComboBox (`ComboBox.tsx`): FieldGroup `paddingEnd` = 높이 × 3/16 − 2 (probe `paddingInlineEnd`), 버튼 앞
   *   `text-to-control` (10/14 em).
   * - DatePicker (`DatePicker.tsx`): `paddingEnd` S 2 · M 4 · L · XL `space(6)` (고정 px), 버튼 앞 `text-to-control`.
   * - DateRangePicker (`DateRangePicker.tsx`): `paddingStart` `edge-to-text` · `paddingEnd` 4 · 버튼 앞 `text-to-control`.
   * - SearchField (`SearchField.tsx`): `paddingStart` `pill` (probe `paddingInline`) · 글리프 `1lh` + `marginEnd`
   *   `text-to-visual` · 지우기 버튼 = 높이의 정사각형 자리 (`ClearButton.tsx` `width: controlSize()`).
   */
  it("3c-3b — field 버튼 끝 여백 · 버튼 앞 간격 · SearchField 글리프 · 글자 자리 = S2 (두 벌)", () => {
    const delegation = (type: string, prefix: string) =>
      (
        COMPONENT_RULES_TABLE as unknown as Record<
          string,
          {
            structure: {
              composition: {
                delegation: {
                  prefix?: string;
                  variables?: Record<string, Record<string, string>>;
                }[];
              };
            };
          }
        >
      )[type]!.structure.composition.delegation.find(
        (entry) => entry.prefix === prefix,
      )!.variables!;
    const px = (ref: string, device: "desktop" | "touch") => {
      if (/^\d+(?:\.\d+)?px$/.test(ref)) return Number.parseFloat(ref);
      const parsed = parseRuleLengthTerms(ref);
      expect(parsed, ref).toBeDefined();
      const { scale, fontBase } = S2_DEVICE[device];
      const sizes = s2SizeTokens(scale) as Record<string, number>;
      const fonts = s2TypographyTokens(fontBase) as unknown as Record<
        string,
        number
      >;
      return parsed!.terms.reduce((total, term) => {
        const name = term.base.slice(1, -1);
        const base = name.startsWith("size.")
          ? sizes[name.slice("size.".length)]!
          : fonts[name.slice("typography.".length)]!;
        expect(base, name).toBeTypeOf("number");
        const ratio =
          device === "touch" && term.touch ? term.touch.ratio : term.ratio;
        return total + base * ratio;
      }, parsed!.add);
    };
    const font = (size: string, device: "desktop" | "touch") => {
      const name = /^\{typography\.(text-[a-z0-9]+)\}$/.exec(
        rules.Input!.sizes[size]!.fontSize as string,
      )![1]!;
      return (
        s2TypographyTokens(S2_DEVICE[device].fontBase) as unknown as Record<
          string,
          number
        >
      )[name]!;
    };
    const height = (size: string, device: "desktop" | "touch") =>
      s2SizeTokens(S2_DEVICE[device].scale)[`height.${size}`]!;
    const near = (actual: number, expected: number, at: string) =>
      expect(
        Math.abs(actual - expected),
        `${at}: ${actual} vs ${expected}`,
      ).toBeLessThan(0.02);
    const DATE_PICKER_END = { XS: 2, S: 2, M: 4, L: 6, XL: 6 } as const;
    for (const size of SIZES)
      for (const device of ["desktop", "touch"] as const) {
        const at = `${size} ${device}`;
        // ComboBox · DatePicker (S2 box, 2026-11-13 — no margins): the box Group's end padding is S2's
        //   `FieldGroup` `paddingEnd` (ComboBox height × 3/16 − border · DatePicker the fixed table); the
        //   value's end padding + the box's gap = `text-to-control` before the button. (The box's values
        //   are px — `catalogFieldBoxStyle` reads the installed desktop maps, as for NumberField.)
        if (device === "desktop") {
          const combo = catalogFieldBoxStyle(size, "ComboBox", true);
          near(
            combo.paddingRight,
            (height(size, device) * 3) / 16 - 2,
            `ComboBox inset ${at}`,
          );
          const probe = table.ComboBox![size]?.[device]?.paddingInlineEnd;
          if (probe !== undefined)
            near(combo.paddingRight, probe, `ComboBox probe ${at}`);
          // (사용자 2026-11-13 「combobox-group 에 gap 4px」 — every size.)
          expect(combo.gap, `ComboBox gap ${at}`).toBe(4);
          const dp = catalogFieldBoxStyle(size, "DatePicker", true);
          near(
            dp.paddingRight,
            DATE_PICKER_END[size],
            `DatePicker inset ${at}`,
          );
          // (The room before the button is the box's gap alone — the DateInput has no end padding,
          //  사용자 2026-11-13: not S2's `text-to-control`.)
          expect(dp.gap, `DatePicker gap ${at}`).toBeGreaterThan(0);
        }
        // DateRangePicker (S2 box, 2026-11-14 — as a DatePicker's): the box's start `edge-to-text`, S2's
        //   end 4; the room before the button is the box's gap alone (the inputs have no end padding).
        if (device === "desktop") {
          const drp = catalogFieldBoxStyle(size, "DateRangePicker", true);
          near(
            drp.paddingLeft,
            (height(size, device) * 3) / 8,
            `DateRangePicker start ${at}`,
          );
          near(drp.paddingRight, 4, `DateRangePicker end ${at}`);
          expect(drp.gap, `DateRangePicker gap ${at}`).toBeGreaterThan(0);
        }
        // SearchField (S2 box, 2026-11-13 — no margins): the glyph `1lh`, the Input's start padding
        //   `text-to-visual` (`catalogFieldBoxInputStart`), no end padding — the clear button is the
        //   control height wide.
        const icon = delegation("SearchField", "sf-icon")[size]!;
        const fontPx = font(size, device);
        near(
          px(icon["--sf-icon-size"]!, device),
          s2LineHeight(fontPx),
          `SearchField glyph size ${at}`,
        );
        const button = delegation("SearchField", "sf-btn")[size]!;
        near(
          px(button["--sf-btn-size"]!, device),
          height(size, device),
          `SearchField clear button ${at}`,
        );
        if (device === "desktop") {
          // (The box's start is the fields' `edge-to-text` — 사용자 2026-11-13 「searchfield-group 에
          //  padding-left 12px」, not S2's `pill` − 2/14 em: an intended difference.)
          const box = catalogFieldBoxStyle(size, "SearchField", true);
          near(
            box.paddingLeft,
            catalogFieldBoxStyle(size, "TextField").paddingLeft,
            `SearchField start ${at}`,
          );
          // (The end is S2's `paddingEnd: 0` — 사용자 2026-11-14 「searchfield-group 에 padding-right:0」.)
          near(box.paddingRight, 0, `SearchField end ${at}`);
        }
      }
  });

  it("3c-2 — field 버튼 · 막대 최소 폭 · 메뉴 항목은 S2 값의 토큰, TextField · SearchField 는 최소 폭 없음", () => {
    const delegation = (type: string, prefix: string) =>
      (
        COMPONENT_RULES_TABLE as unknown as Record<
          string,
          {
            structure?: {
              composition?: {
                delegation?: {
                  prefix?: string;
                  variables?: Record<string, Record<string, string>>;
                }[];
              };
            };
          }
        >
      )[type]!.structure!.composition!.delegation!.find(
        (entry) => entry.prefix === prefix,
      )!.variables!;
    // (The field button's square is the Button rule's `field-button` `sm-<size>` block — one place for
    //  the FieldButton origin and every field, 2026-12-18.)
    const fieldButton = (
      rules.Button as unknown as {
        containerVariants: Record<
          string,
          Record<string, { styles: Record<string, string> }>
        >;
      }
    ).containerVariants["field-button"]!;
    for (const size of SIZES)
      expect(fieldButton[`sm-${size}`]!.styles.width).toBe(
        `var(--catalog-token-size-field-button-${size})`,
      );
    for (const size of Object.values(rules.ProgressBar!.sizes))
      expect(size.minWidth).toBe("{size.bar.min-width}");
    for (const type of ["TextField", "SearchField"])
      for (const size of Object.values(rules[type]!.sizes))
        expect(size.minWidth, type).toBeUndefined();
    // S2 `menuitem` = `control({wrap, icon})` 테두리 없음: (32 − 18) / 2 = 7.
    const item = rules.ListBoxItem!.sizes.M!;
    expect([item.minHeight, item.borderWidth, item.paddingY]).toEqual([
      "{size.height.M}",
      "{border.width.none}",
      ((t) => (t.controlSize.md.M - s2LineHeight(S2_FONT_SIZE_BASE)) / 2)(
        oracle.tokens,
      ),
    ]);
  });
  it("3c-3b ③ — field label ↔ control 간격 = S2 `--field-gap` (두 벌)", () => {
    const px = (ref: string, device: "desktop" | "touch") => {
      const parsed = parseRuleLengthTerms(ref)!;
      expect(parsed, ref).toBeDefined();
      const { scale, fontBase } = S2_DEVICE[device];
      const sizes = s2SizeTokens(scale) as Record<string, number>;
      const fonts = s2TypographyTokens(fontBase) as unknown as Record<
        string,
        number
      >;
      return parsed.terms.reduce((total, term) => {
        const name = term.base.slice(1, -1);
        const base = name.startsWith("size.")
          ? sizes[name.slice("size.".length)]!
          : fonts[name.slice("typography.".length)]!;
        const ratio =
          device === "touch" && term.touch ? term.touch.ratio : term.ratio;
        return total + base * ratio;
      }, parsed.add);
    };
    for (const device of ["desktop", "touch"] as const) {
      const { scale, fontBase } = S2_DEVICE[device];
      const height = (size: string) => s2SizeTokens(scale)[`height.${size}`]!;
      const line = (font: string) =>
        (s2TypographyTokens(fontBase) as unknown as Record<string, number>)[
          `${font}--line-height`
        ]!;
      // S2 `field()`: `--field-gap` = centerPadding('var(--field-height)') = (control 높이 − 1lh) / 2 — 라벨의
      // paddingBottom · 도움말의 paddingTop (Field.tsx · style-utils.ts). 1lh = 그 크기의 S2 field 글자
      // (`controlFont` — XS ui-xs … XL ui-xl) 의 행간 — 루트 글자가 한 단 위인 TimeField · ColorField 도.
      const FIELD_FONT: Readonly<Record<string, string>> = {
        XS: "text-2xs",
        S: "text-xs",
        M: "text-sm",
        L: "text-base",
        XL: "text-lg",
      };
      for (const type of [
        "TextField",
        "TextArea",
        "TimeField",
        "DateField",
        "NumberField",
        "Select",
        "ComboBox",
        "DatePicker",
        "DateRangePicker",
        "ColorField",
        "SearchField",
      ])
        for (const [size, block] of Object.entries(rules[type]!.sizes)) {
          const ref = ruleSizeLengthRef(block, "gap");
          expect(ref, `${type}.${size}`).toBeDefined();
          expect(px(ref!, device), `${device} ${type}.${size}`).toBeCloseTo(
            (height(size) - line(FIELD_FONT[size]!)) / 2,
            10,
          );
          // (3c-3c: the field root's own font is the S2 field font too — TimeField · ColorField were one step up.)
          expect(block.fontSize, `${type}.${size} fontSize`).toBe(
            `{typography.${FIELD_FONT[size]}}`,
          );
        }
    }
  });
});

/**
 * 설치본 소스의 크기 표 — `anchor` 뒤 첫 `{ … }` (중첩 없는 칸) 의 `이름: 숫자` 와, anchor 바로 뒤 `default: n`.
 * S2 style macro 의 크기별 숫자 표를 손으로 옮기지 않고 읽는다 (fixture 추출기가 컴포넌트 표는 뽑지 않는다).
 */
function s2SizeTable(
  file: string,
  anchor: RegExp,
): Readonly<Record<string, number>> {
  const source = readFileSync(
    resolve(__dirname, "../../../../node_modules/@react-spectrum/s2/src", file),
    "utf8",
  );
  const at = anchor.exec(source);
  if (!at) throw new Error(`${file}: ${anchor} 없음`);
  const rest = source.slice(at.index + at[0].length);
  const table: Record<string, number> = {};
  const fallback = /^\s*default:\s*(\d+)/.exec(rest);
  const block = /\{([^{}]*)\}/.exec(rest)![1]!;
  for (const [, name, value] of block.matchAll(/(\w+):\s*(\d+)/g))
    table[name!] = Number(value);
  if (fallback) table.default = Number(fallback[1]);
  return table;
}

describe("ADR-295 G4 — 3c-3c ① 컴포넌트 고정 치수 = S2 설치본 표", () => {
  type Rule = {
    sizes: Record<string, Record<string, unknown>>;
    structure?: {
      composition?: {
        sizeSelectors?: Record<string, Record<string, Record<string, string>>>;
      };
    };
  };
  const rules = COMPONENT_RULES_TABLE as unknown as Record<string, Rule>;
  const heights = (type: string, key = "height") =>
    Object.fromEntries(
      Object.entries(rules[type]!.sizes).map(([size, block]) => [
        size,
        block[key],
      ]),
    );

  it("ColorSwatch · ColorSwatchPicker swatch = S2 ColorSwatch (XS · S · M · L)", () => {
    const s2 = s2SizeTable("ColorSwatch.tsx", /size:\s*\{\s*size:\s*/);
    const expected = { XS: s2.XS, S: s2.S, M: s2.M, L: s2.L };
    expect(heights("ColorSwatch")).toEqual(expected);
    expect(heights("ColorSwatchPicker", "iconSize")).toEqual(expected);
  });

  it("ProgressCircle 지름 = S2 (default = M)", () => {
    const s2 = s2SizeTable(
      "ProgressCircle.tsx",
      /const wrapper[\s\S]*?size:\s*\{/,
    );
    expect(heights("ProgressCircle")).toEqual({
      S: s2.S,
      M: s2.default,
      L: s2.L,
    });
  });

  it("Slider thumb (indicator.thumbSize · SliderThumb · SliderTrack.thumbSize) = S2 thumb", () => {
    const s2 = s2SizeTable(
      "Slider.tsx",
      /thumbStyle:\s*\{\s*default:\s*\{\s*size:\s*/,
    );
    const expected = { S: s2.S, M: s2.M, L: s2.L, XL: s2.XL };
    expect(
      Object.fromEntries(
        Object.entries(rules.Slider!.sizes).map(([size, block]) => [
          size,
          (block.indicator as { thumbSize: number }).thumbSize,
        ]),
      ),
    ).toEqual(expected);
    expect(heights("SliderThumb")).toEqual(expected);
    expect(heights("SliderTrack", "thumbSize")).toEqual(expected);
  });
});

/** 설치본 소스에서 `pattern` 의 첫 캡처 숫자. */
function s2Value(file: string, pattern: RegExp): number {
  const source = readFileSync(
    resolve(__dirname, "../../../../node_modules/@react-spectrum/s2/src", file),
    "utf8",
  );
  const match = pattern.exec(source);
  if (!match) throw new Error(`${file}: ${pattern} 없음`);
  return Number(match[1]);
}

describe("ADR-295 G4 — 3c-3c ②a 크기 축 없는 S2 고정 치수 (모든 크기에)", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    { sizes: Record<string, Record<string, unknown>> }
  >;
  const every = (type: string, key: string) =>
    Object.values(rules[type]!.sizes).map((block) => block[key]);

  it("Toast 최소 높이 = S2 Toast minHeight (높이는 내용)", () => {
    const s2 = s2Value("Toast.tsx", /borderRadius: 'lg',\s*minHeight: (\d+)/);
    expect(new Set(every("Toast", "minHeight"))).toEqual(new Set([s2]));
    expect(new Set(every("Toast", "height"))).toEqual(new Set([0]));
  });

  it("TreeView 행 = S2 TreeView row height — manualBoxRules TreeItem · Tree rule 의 행 잎 (생성 Tree.css) 둘 다", () => {
    const s2 = s2Value(
      "TreeView.tsx",
      /display: 'flex',\s*height: (\d+),\s*width: 'full'/,
    );
    // (ADR-295 후속: S2 sizing 숫자 — `scaled`, 터치 × 1.25.)
    expect(manualBoxRule("TreeItem")!.visual?.minHeight).toBe(
      `{length.size.unit*${s2}/1}`,
    );
    // (the Tree rule's row leaf — ADR-345: the manual `Tree.css` row moved there; the generated sheet states the same ref)
    const sheet = readFileSync(
      resolve(
        __dirname,
        "../../../../../../packages/shared/src/components/styles/generated/Tree.css",
      ),
      "utf8",
    );
    const row =
      /\.react-aria-TreeItem \{\s*min-height: calc\(var\(--catalog-token-size-unit\) \* (\d+) \/ 1\);/.exec(
        sheet,
      );
    expect(Number(row![1])).toBe(s2);
  });

  it("Calendar · RangeCalendar 월 블록 간격 = S2 Calendar root gap", () => {
    const s2 = s2Value("Calendar.tsx", /flexDirection: 'column',\s*gap: (\d+)/);
    expect(every("Calendar", "gap")).toEqual([s2]);
    expect(every("RangeCalendar", "gap")).toEqual([s2]);
  });

  // 사용자 결정 2026-12-06 「가까운 단계로」: S2 의 기간 안 날짜 hover (`blue-500` · invalid `negative-300`) 는
  //   테마 역할이 없는 단이라 가장 가까운 역할 — accent 400 (`chart-accent-4`) · negative 200/300
  //   (`negative-subtle`). 종전의 `color-mix(accent-subtle 50%, accent)` 는 두 번째 파생식이었다.
  it("RangeCalendar 기간 안 날짜 hover = S2 `blue-500` · `negative-300` 의 가까운 테마 역할", () => {
    const source = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/Calendar.tsx",
      ),
      "utf8",
    );
    expect(source).toMatch(
      /range: \{\s*isHovered: \{\s*default: 'blue-500',\s*isInvalid: \{\s*default: 'negative-300'/,
    );
    const cell = (
      COMPONENT_RULES_TABLE.RangeCalendar as unknown as {
        partStateStyles: Record<string, Record<string, unknown>>;
      }
    ).partStateStyles["& .react-aria-CalendarCell%"]!;
    const at = (state: Record<string, boolean>) =>
      evaluateConditionTree(cell.background as never, state as never);
    expect(at({ isSelected: true, isHovered: true })).toBe(
      "var(--chart-accent-4)",
    );
    expect(at({ isSelected: true, isHovered: true, isInvalid: true })).toBe(
      "var(--negative-subtle)",
    );
    expect(at({ isSelected: true })).toBe("transparent");
    expect(at({ isSelected: true, isInvalid: true })).toBe("transparent");
    expect(JSON.stringify(cell.background)).not.toContain("color-mix");
  });

  // 사용자 「진행」 2026-12-06: S2 `DateField.tsx` `dateSegment` — paddingX 2 (구두점 0) · paddingY 2. S2 의 조각은
  //   block 안 inline span 이라 위아래 padding 이 줄 자리를 늘리지 않고 focus 바탕만 키운다. 우리 조각은
  //   DateInput (inline-flex) 의 flex item 이라 같은 padding 이 상자를 4 키운다 — `margin-block` 음수로 자리를
  //   그대로 둔다.
  it("DateSegment 여백 = S2 `dateSegment` (paddingX 2 · 구두점 0 · paddingY 2, 자리는 그대로)", () => {
    const source = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/DateField.tsx",
      ),
      "utf8",
    );
    expect(source).toMatch(
      /paddingX: \{\s*default: 2,\s*isPunctuation: 0\s*\},\s*paddingY: 2,/,
    );
    const segment = (
      COMPONENT_RULES_TABLE.DateInput as unknown as {
        structure: {
          composition: {
            delegation: Array<{
              childSelector?: string;
              bridges?: Record<string, string>;
              states?: Record<string, Record<string, string>>;
            }>;
          };
        };
      }
    ).structure.composition.delegation.find(
      (entry) => entry.childSelector === ".react-aria-DateSegment",
    )!;
    expect(segment.bridges?.padding).toBe("2px 2px");
    expect(segment.bridges?.["margin-block"]).toBe("-2px");
    expect(segment.states?.['[data-type="literal"]']?.padding).toBe("2px 0");
  });

  it("DropZone 높이 = 내용 (S2 DropZone 에 높이 · 최소 높이 지정 없음)", () => {
    expect(new Set(every("DropZone", "height"))).toEqual(new Set([0]));
  });

  // 2026-11-28 사용자 결정: Keyboard = S2 Menu `keyboard` 글자 — 바탕 · 테두리 · 모서리 · 여백 없음, `ui` 글자,
  //   `gray-600` (= `{color.field-placeholder}`). 옛 값은 RAC starter `Menu.css` `kbd` 칩이었다.
  it("Keyboard = S2 Menu `keyboard` (글자뿐 — 칩 없음)", () => {
    const menu = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/Menu.tsx",
      ),
      "utf8",
    );
    const block = /let keyboard = style<[^>]*>\(\{([\s\S]*?)\n\}\);/.exec(
      menu,
    )![1]!;
    expect(block).toMatch(/font: 'ui'/);
    expect(block).toMatch(/default: 'gray-600'/);
    expect(block).not.toMatch(
      /backgroundColor|borderWidth|borderRadius|padding/,
    );

    const rule = (
      COMPONENT_RULES_TABLE as unknown as Record<
        string,
        {
          variants: Record<string, { paint?: Record<string, unknown> }>;
          sizes: Record<string, Record<string, unknown>>;
        }
      >
    ).Keyboard!;
    const paint = rule.variants.default!.paint!;
    expect(paint.backgroundColor).toBeUndefined();
    expect(paint.borderColor).toBeUndefined();
    expect(paint.color).toEqual({ default: "{color.field-placeholder}" });
    expect(new Set(every("Keyboard", "fontSize"))).toEqual(
      new Set(["{typography.text-sm}"]),
    );
    expect(new Set(every("Keyboard", "paddingX"))).toEqual(new Set([0]));
    expect(new Set(every("Keyboard", "borderWidth"))).toEqual(
      new Set(["{border.width.none}"]),
    );
    expect(new Set(every("Keyboard", "borderRadius"))).toEqual(
      new Set(["{radius.none}"]),
    );
  });
});

describe("ADR-295 G4 — 3c-3c ②b-1 control 높이 형 (Tooltip · Menu section header · Breadcrumbs)", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    { sizes: Record<string, Record<string, unknown>> }
  >;
  const source = (file: string) =>
    readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src",
        file,
      ),
      "utf8",
    );

  it("Tooltip = S2 Tooltip: 최소 높이 24 (control S) · 글자 ui-sm · 좌우 높이 × 3/8 · 위아래 centerPadding (모든 크기)", () => {
    const s2 = source("Tooltip.tsx");
    const minHeight = Number(/minHeight: (\d+),\s*boxSizing/.exec(s2)![1]);
    const font =
      /minHeight: \d+,\s*boxSizing: 'border-box',\s*font: '([\w-]+)'/.exec(
        s2,
      )![1];
    expect(s2).toMatch(
      /paddingX: 'edge-to-text',\s*paddingY: centerPadding\(\)/,
    );
    expect(S2_CONTROL_HEIGHT.S).toBe(minHeight);
    for (const [size, block] of Object.entries(rules.Tooltip!.sizes)) {
      expect(block.minHeight, size).toBe("{size.height.S}");
      expect(FONT_NAME[String(block.fontSize).slice(12, -1)], size).toBe(font);
      expect(
        parseRuleLengthRef(ruleSizeLengthRef(block, "paddingX")!),
        size,
      ).toMatchObject({
        base: "{size.height.S}",
        ratio: 3 / 8,
      });
      expect(block.paddingY, size).toBe((minHeight - 16) / 2);
    }
  });

  it("Menu section header = S2 sectionHeader: 최소 높이 control · 글자 ui bold · centerPadding", () => {
    const s2 = source("Menu.tsx");
    expect(s2).toMatch(
      /minHeight: controlSize\(\),\s*paddingY: centerPadding\(\)/,
    );
    const font =
      /export let sectionHeading = style\(\{\s*font: '([\w-]+)'/.exec(s2)![1];
    for (const [size, block] of Object.entries(rules.Header!.sizes)) {
      expect(block.minHeight, size).toBe(`{size.height.${size}}`);
      expect(FONT_NAME[String(block.fontSize).slice(12, -1)], size).toBe(font);
      expect(block.fontWeight, size).toBe(700);
      const height = S2_CONTROL_HEIGHT[size as keyof typeof S2_CONTROL_HEIGHT];
      expect(block.paddingY, size).toBe((height - 18) / 2);
    }
  });

  it("Breadcrumbs 높이 = S2 항목 `height: controlSize()` (최소 높이 control 토큰)", () => {
    expect(source("Breadcrumbs.tsx")).toMatch(/height: controlSize\(\)/);
    for (const [size, block] of Object.entries(rules.Breadcrumbs!.sizes)) {
      expect(block.minHeight, size).toBe(`{size.height.${size}}`);
      expect(block.height, size).toBe(0);
    }
  });
});

describe("ADR-295 G4 — 3c-3c ②b-2 ColorArea · StatusLight · Tag 간격", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    {
      sizes: Record<string, Record<string, unknown>>;
      structure?: {
        composition?: { containerStyles?: Record<string, string> };
      };
    }
  >;

  it("StatusLight: 점 = S2 light 표 · 행 = controlFont 행간 · 점 ↔ 글자 = text-to-visual", () => {
    expect(
      readFileSync(
        resolve(
          __dirname,
          "../../../../node_modules/@react-spectrum/s2/src/StatusLight.tsx",
        ),
        "utf8",
      ),
    ).toMatch(/gap: 'text-to-visual'/);
    const dots = s2SizeTable(
      "StatusLight.tsx",
      /const light = style[\s\S]*?size:\s*\{\s*size:\s*/,
    );
    for (const [size, block] of Object.entries(rules.StatusLight!.sizes)) {
      expect((block.indicator as { dotSize: number }).dotSize, size).toBe(
        dots[size],
      );
      // (행 = 글자 한 줄 — S2 는 높이를 두지 않는다: height 0 + controlFont 행간 토큰, ADR-295 후속 B3.)
      expect(block.height, size).toBe(0);
      expect(resolveToken(block.lineHeight as TokenRef), size).toBe(
        s2LineHeight(s2FontSize({ S: -1, M: 0, L: 1, XL: 2 }[size]!)),
      );
      // (ADR-295 후속: S2 `text-to-visual` = 6/14 em, 터치 8/17 em — Button 아이콘 간격과 같은 형.)
      expect(
        parseRuleLengthRef(ruleSizeLengthRef(block, "gap")!),
        size,
      ).toMatchObject({
        base: block.fontSize,
        ratio: 6 / 14,
        touch: { ratio: 8 / 17 },
      });
    }
  });

  it("TagList 간격 = S2 Tag `margin` × 2 (크기 무관)", () => {
    const margin = s2Value("TagGroup.tsx", /\n {2}margin: (\d+),/);
    expect(
      new Set(Object.values(rules.TagList!.sizes).map((b) => b.gap)),
    ).toEqual(new Set([margin * 2]));
  });
});

describe("ADR-295 G4 — 3c-3c ②c Tab 높이 · TabList 간격 = S2 density", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    {
      sizes: Record<string, Record<string, unknown>>;
      densities?: Record<string, { gap?: number }>;
      structure?: {
        composition?: {
          containerVariants?: Record<
            string,
            Record<string, { styles?: Record<string, string> }>
          >;
        };
      };
    }
  >;

  it("Tab 높이 = S2 `tab` height (compact 32 · regular 48) — density 축, size 는 글자만", () => {
    const s2 = s2SizeTable(
      "Tabs.tsx",
      /gap: 'text-to-visual',\s*height: \{\s*orientation: \{\s*horizontal: \{\s*density: /,
    );
    expect(s2).toEqual({ compact: 32, regular: 48 });
    const variants =
      rules.Tab!.structure!.composition!.containerVariants!.density!;
    // (S2 sizing numbers — the scaled length ref: desktop px, touch × 1.25 — D3 3단계 2026-12-05.)
    for (const [density, height] of Object.entries(s2))
      expect(variants[density]?.styles?.height).toBe(
        `{length.size.unit*${height}/1}`,
      );
    for (const block of Object.values(rules.Tab!.sizes)) {
      expect(block.height).toBe(0);
      expect(block.paddingX).toBe(0);
    }
  });

  it("TabList 간격 = S2 `tablist` gap (compact 24 · regular 32)", () => {
    const s2 = s2SizeTable(
      "Tabs.tsx",
      /const tablist = style\(\{\s*display: 'flex',\s*gap: \{\s*orientation: \{\s*horizontal: \{\s*density: /,
    );
    expect(s2).toEqual({ compact: 24, regular: 32 });
    for (const [density, gap] of Object.entries(s2))
      expect(rules.TabList!.densities![density]?.gap).toBe(gap);
  });
});

describe("ADR-295 G4 — 3c-3c ②c Slider track 행 · 막대 = S2", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    {
      sizes: Record<string, Record<string, unknown>>;
      structure?: {
        composition?: {
          sizeSelectors?: Record<
            string,
            Record<string, Record<string, string>>
          >;
        };
      };
    }
  >;

  it("막대 = S2 `trackStyling` (thin 4 · thick 16), 모든 크기", () => {
    const s2 = s2SizeTable(
      "Slider.tsx",
      /const trackStyling = \{\s*height: \{\s*trackStyle: /,
    );
    expect(s2).toEqual({ thin: 4, thick: 16 });
    // (2026-11-18: the bar is the SliderTrackBar node — S2 `upperTrack`.)
    for (const block of Object.values(rules.SliderTrackBar!.sizes))
      expect(block.height).toBe(s2.thin);
    expect(CATALOG_SLIDER_THICK_TRACK.height).toBe(s2.thick);
  });

  it("track 행 = S2 `track` height (24 · 32 · 40 · 48) = SliderTrack 의 높이 (막대는 그 가운데)", () => {
    const s2 = s2SizeTable(
      "Slider.tsx",
      /export let track = style\(\{[^}]*?height: \{\s*size: /,
    );
    expect(s2).toEqual({ S: 24, M: 32, L: 40, XL: 48 });
    for (const [size, row] of Object.entries(s2))
      expect(rules.SliderTrack!.sizes[size]!.height).toBe(row);
    // (The row is a flex line centering its bar — no margins, no `::before` hit box.)
    expect(
      COMPONENT_RULES_TABLE.SliderTrack.structure?.containerStyles,
    ).toMatchObject({ display: "flex", alignItems: "center" });
    expect(
      rules.Slider!.structure!.composition!.sizeSelectors!.M![
        ".react-aria-SliderTrack"
      ],
    ).toBeUndefined();
  });
});

describe("ADR-295 G4 — 3c-3c ③ MenuItem = S2 menuitem (control 형 · label · description 글자)", () => {
  const source = (file: string) =>
    readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src",
        file,
      ),
      "utf8",
    );
  const rule = COMPONENT_RULES_TABLE.MenuItem as unknown as {
    sizes: Record<string, Record<string, unknown>>;
    structure: {
      composition: {
        sizeSelectors: Record<string, Record<string, Record<string, string>>>;
      };
    };
  };
  const CONTROL_FONT: Readonly<Record<string, string>> = {
    S: "ui-sm",
    M: "ui",
    L: "ui-lg",
    XL: "ui-xl",
  };
  const fontName = (css: string) =>
    FONT_NAME[/var\(--(text-[\w-]+)\)/.exec(css)![1]!];

  it("항목 = `control({ shape: 'default', icon: true })` — 최소 높이 control · centerPadding · edge-to-text · text-to-visual", () => {
    const menu = source("Menu.tsx");
    expect(menu).toMatch(
      /export let menuitem = style<[\s\S]*?\.\.\.control\(\{shape: 'default', wrap: true, icon: true\}\)/,
    );
    for (const [size, block] of Object.entries(rule.sizes)) {
      const height = S2_CONTROL_HEIGHT[size as keyof typeof S2_CONTROL_HEIGHT];
      expect(block.minHeight, size).toBe(`{size.height.${size}}`);
      expect(FONT_NAME[String(block.fontSize).slice(12, -1)], size).toBe(
        CONTROL_FONT[size],
      );
      expect(block.paddingY, size).toBe(
        (height - (resolveToken(block.lineHeight as TokenRef) as number)) / 2,
      );
      expect(
        parseRuleLengthRef(ruleSizeLengthRef(block, "paddingX")!),
        size,
      ).toMatchObject({ base: `{size.height.${size}}`, ratio: 3 / 8 });
      // S2 `menuitem` turns `control()`'s gap off (`columnGap: 0`) — its parts carry their own
      //   margins (2026-11-18): the check mark · checkbox `text-to-control`, the icon `text-to-visual`.
      expect(block.gap, size).toBeUndefined();
      const font = String(block.fontSize).slice(1, -1);
      const selectors = (
        rule.structure?.composition as {
          sizeSelectors?: Record<
            string,
            Record<string, Record<string, string>>
          >;
        }
      ).sizeSelectors?.[size];
      expect(
        selectors?.['.react-aria-Icon[slot="selection"]']?.["margin-right"],
        size,
      ).toBe(`{length.${font}*10/14}`);
      expect(
        selectors?.['.react-aria-Icon[slot="icon"]']?.["margin-right"],
        size,
      ).toBe(`{length.${font}*6/14~8/17}`);
    }
    expect(menu).toMatch(
      /\.\.\.control\(\{shape: 'default', wrap: true, icon: true\}\),\s*columnGap: 0/,
    );
    expect(
      (
        COMPONENT_RULES_TABLE.MenuItem as unknown as {
          structure: { containerStyles: Record<string, unknown> };
        }
      ).structure.containerStyles,
    ).toMatchObject({
      display: "grid",
      columnGap: "0px",
    });
  });

  it("label = controlFont · medium, description = S ui-xs · M ui-sm · L ui · XL ui-lg", () => {
    const menu = source("Menu.tsx");
    expect(menu).toMatch(
      /export let label = style<\{size: string\}>\(\{\s*gridArea: 'label',\s*font: controlFont\(\),[\s\S]*?fontWeight: 'medium'/,
    );
    const description =
      /export let description = style<[\s\S]*?size: \{\s*S: '([\w-]+)',\s*M: '([\w-]+)',\s*L: '([\w-]+)',\s*XL: '([\w-]+)'/.exec(
        menu,
      )!;
    const s2Description = {
      S: description[1],
      M: description[2],
      L: description[3],
      XL: description[4],
    };
    for (const [size, selectors] of Object.entries(
      rule.structure.composition.sizeSelectors,
    )) {
      const label = selectors['.react-aria-Text[slot="label"]']!;
      expect(fontName(label["font-size"]!), size).toBe(CONTROL_FONT[size]);
      expect(label["font-weight"], size).toBe("500");
      expect(
        fontName(
          selectors['.react-aria-Text[slot="description"]']!["font-size"]!,
        ),
        size,
      ).toBe(s2Description[size as keyof typeof s2Description]);
    }
  });
});

describe("S2 체크리스트 §4.1 — ListBoxItem 글자 단계 = S2 Picker 항목 (label · description)", () => {
  const menu = readFileSync(
    resolve(
      __dirname,
      "../../../../node_modules/@react-spectrum/s2/src/Menu.tsx",
    ),
    "utf8",
  );
  const rule = COMPONENT_RULES_TABLE.ListBoxItem as unknown as {
    sizes: Record<string, Record<string, unknown>>;
    structure: {
      composition?: {
        sizeSelectors?: Record<string, Record<string, Record<string, string>>>;
      };
    };
  };
  const fontName = (css: string | undefined) =>
    css === undefined
      ? undefined
      : FONT_NAME[/var\(--(text-[\w-]+)\)/.exec(css)?.[1] ?? ""];

  it("label = 항목의 control 글자 · 500, description = S ui-xs · M ui-sm · L ui · XL ui-lg (XS 는 S2 에 없어 S 값)", () => {
    // (S2 `PickerItem` — `Picker.tsx` — uses Menu.tsx's `label({size})` · `description({size})`.)
    const description =
      /export let description = style<[\s\S]*?size: \{\s*S: '([\w-]+)',\s*M: '([\w-]+)',\s*L: '([\w-]+)',\s*XL: '([\w-]+)'/.exec(
        menu,
      )!;
    const s2Description: Record<string, string> = {
      XS: description[1]!,
      S: description[1]!,
      M: description[2]!,
      L: description[3]!,
      XL: description[4]!,
    };
    expect(menu).toMatch(
      /export let label = style<\{size: string\}>\(\{\s*gridArea: 'label',\s*font: controlFont\(\),[\s\S]*?fontWeight: 'medium'/,
    );
    for (const [size, block] of Object.entries(rule.sizes)) {
      const selectors = rule.structure.composition?.sizeSelectors?.[size];
      const label = selectors?.['.react-aria-Text[slot="label"]'];
      // The label is the item's control font (its size block — S2 `controlFont()`).
      expect(fontName(label?.["font-size"]), size).toBe(
        FONT_NAME[String(block.fontSize).slice(12, -1)],
      );
      expect(label?.["font-weight"], size).toBe("500");
      expect(
        fontName(
          selectors?.['.react-aria-Text[slot="description"]']?.["font-size"],
        ),
        size,
      ).toBe(s2Description[size]);
    }
  });

  it("ListBox rule · Canvas 의 목록 part rule 은 글자 크기를 고정하지 않는다 (크기별 값은 ListBoxItem 한 곳)", () => {
    const rootSelectors = (
      COMPONENT_RULES_TABLE.ListBox as unknown as {
        structure: {
          composition: {
            rootSelectors: Record<
              string,
              { nested?: Record<string, Record<string, string>> }
            >;
          };
        };
      }
    ).structure.composition.rootSelectors;
    for (const [scope, block] of Object.entries(rootSelectors))
      for (const [selector, declarations] of Object.entries(block.nested ?? {}))
        if (/\[slot="(label|description)"\]/.test(selector)) {
          expect(declarations["font-size"], `${scope} ${selector}`).toBe(
            undefined,
          );
          expect(declarations["line-height"], `${scope} ${selector}`).toBe(
            undefined,
          );
        }
    for (const part of manualBoxRule("ListBox")?.parts ?? [])
      if (part.childType === "Text") {
        expect(part.visual.fontSize, String(part.childProps?.slot)).toBe(
          undefined,
        );
        expect(part.visual.lineHeight, String(part.childProps?.slot)).toBe(
          undefined,
        );
      }
  });
});

describe("ADR-295 후속 — 글자 단계 = S2 controlFont (Breadcrumbs · Table 칸)", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    {
      sizes: Record<string, Record<string, unknown>>;
      densities?: Record<string, { paddingY?: number }>;
    }
  >;
  const source = (file: string) =>
    readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src",
        file,
      ),
      "utf8",
    );
  const CONTROL_FONT: Readonly<Record<string, string>> = {
    S: "ui-sm",
    M: "ui",
    L: "ui-lg",
    XL: "ui-xl",
  };
  const fontOf = (block: Record<string, unknown>) =>
    FONT_NAME[String(block.fontSize).slice(12, -1)];

  it("Breadcrumbs · Breadcrumb 글자 = S2 링크 `font: controlFont()` (크기별)", () => {
    expect(source("Breadcrumbs.tsx")).toMatch(
      /const linkStyles = style<[\s\S]*?font: controlFont\(\)/,
    );
    for (const type of ["Breadcrumbs", "Breadcrumb"])
      for (const [size, block] of Object.entries(rules[type]!.sizes))
        expect(fontOf(block), `${type} ${size}`).toBe(CONTROL_FONT[size]);
  });

  it("Table 칸 글자 = S2 cell · column `fontSize: controlFont()` (M) · 행 = S2 행 높이 32 · 40 · 48", () => {
    const table = source("TableView.tsx");
    expect(table).toMatch(
      /const cell = style<[\s\S]*?fontSize: controlFont\(\)/,
    );
    const rows =
      /ROW_HEIGHTS = \{\s*compact: \{\s*medium: (\d+)[\s\S]*?regular: \{\s*medium: (\d+)[\s\S]*?spacious: \{\s*medium: (\d+)/.exec(
        table,
      )!;
    const s2Rows = {
      compact: Number(rows[1]),
      regular: Number(rows[2]),
      spacious: Number(rows[3]),
    };
    for (const type of ["Cell", "Column"])
      expect(fontOf(rules[type]!.sizes.M!), type).toBe(CONTROL_FONT.M);
    const cellBlock = rules.Cell!.sizes.M!;
    const line = resolveToken(cellBlock.lineHeight as TokenRef) as number;
    for (const [density, height] of Object.entries(s2Rows))
      expect(
        line + 2 * rules.Cell!.densities![density]!.paddingY!,
        `Cell ${density}`,
      ).toBe(height);
    // 머리글 = S2 `DEFAULT_HEADER_HEIGHT.medium` (density 무관 — ADR-295 후속 B2): 줄 + 여백 × 2 + 아래 선 1.
    const header = Number(
      /DEFAULT_HEADER_HEIGHT = \{\s*medium: (\d+)/.exec(table)![1],
    );
    const column = rules.Column!;
    expect(column.densities).toBeUndefined();
    expect(
      (resolveToken(column.sizes.M!.lineHeight as TokenRef) as number) +
        2 * Number(column.sizes.M!.paddingY) +
        1,
    ).toBe(header);
    expect(ruleSizeLengthRef(column.sizes.M!, "minHeight")).toBe(
      `{length.size.unit*${header}/1}`,
    );
    // 머리글 칸의 이름 Text 도 칸 글자 (Column 직속 · 정렬 이름 Group 안 — manual part rule).
    const parts = (manualBoxRule("Column")?.parts ?? []).filter(
      (part) => part.childType === "Text",
    );
    expect(parts.map((part) => part.via ?? null).sort()).toEqual(
      ["Group", null].sort(),
    );
    for (const part of parts)
      expect(part.visual.fontSize).toBe(rules.Column!.sizes.M!.fontSize);
  });
});

describe("ADR-295 후속 — 필드 버튼 테두리 = S2 (없음)", () => {
  const source = (file: string) =>
    readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src",
        file,
      ),
      "utf8",
    );

  it("S2 Picker · NumberField · ComboBox · DatePicker 버튼 = `borderStyle: 'none'` → Button rule field-button 블록 border-width 0", () => {
    expect(source("Picker.tsx")).toMatch(
      /const inputButton = style<[\s\S]*?borderStyle: \{\s*default: 'none'/,
    );
    for (const file of ["NumberField.tsx", "ComboBox.tsx", "DatePicker.tsx"])
      expect(source(file), file).toMatch(/borderStyle: 'none'/);
    const blocks = (
      COMPONENT_RULES_TABLE as unknown as Record<
        string,
        {
          containerVariants?: Record<
            string,
            Record<string, { styles?: Record<string, string> }>
          >;
        }
      >
    ).Button!.containerVariants!["field-button"]!;
    for (const [size, block] of Object.entries(blocks))
      expect(block.styles?.["border-width"], size).toBe("0");
  });
});

describe("ADR-295 후속 — Tab 글자 = S2 Tabs 루트 `font: 'ui'` (크기 무관)", () => {
  it("Tab · Tabs 의 모든 크기 글자 = ui", () => {
    const s2 = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/Tabs.tsx",
      ),
      "utf8",
    );
    const font = /const tabs = style\(\s*\{[\s\S]*?font: '([\w-]+)'/.exec(
      s2,
    )![1];
    const sizes = COMPONENT_RULES_TABLE as unknown as Record<
      string,
      { sizes: Record<string, { fontSize?: string }> }
    >;
    for (const [size, block] of [
      ...Object.entries(sizes.Tab!.sizes),
      ...Object.entries(sizes.Tabs!.sizes),
    ])
      expect(FONT_NAME[String(block.fontSize).slice(12, -1)], size).toBe(font);
  });
});

describe("ADR-295 후속 — picker 팝오버 안 섹션 머리글 = S2 listboxHeader (사용자 결정 「팝오버 안만 S2」)", () => {
  it("최소 높이 = picker 크기의 control 높이 · 위아래 centerPadding · 좌우 edgeToText · 글자 ui bold — 사용자 컴포넌트 목록만", () => {
    const s2 = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/ComboBox.tsx",
      ),
      "utf8",
    );
    expect(s2).toMatch(
      /export let listboxHeader = style<[\s\S]*?minHeight: controlSize\(\),\s*paddingY: centerPadding\(\),\s*marginX: \{\s*size: \{\s*S: `\[\$\{edgeToText\(24\)\}\]`/,
    );
    const selectors = (
      COMPONENT_RULES_TABLE as unknown as Record<
        string,
        {
          structure: {
            composition: {
              rootSelectors: Record<
                string,
                {
                  styles?: Record<string, string>;
                  nested?: Record<string, Record<string, string>>;
                }
              >;
            };
          };
        }
      >
    ).ListBox!.structure.composition.rootSelectors;
    // (ADR-297 Phase 3c: the row height is the ListBox's state tree — in a Popover, a document node; the
    //  Header rule stays a descendant selector)
    const block = selectors["&[data-catalog-id]:is(.react-aria-Popover *)"]!;
    const rowHeight = (size?: string) =>
      evaluateConditionTree(
        (
          COMPONENT_RULES_TABLE as unknown as Record<
            string,
            { structure?: { stateStyles?: Record<string, unknown> } }
          >
        ).ListBox!.structure!.stateStyles!["--lb-control-h"] as never,
        { inPopover: true, isCatalogNode: true, ...(size ? { size } : {}) },
      );
    expect(rowHeight()).toBe("var(--catalog-token-size-height-M)");
    const header = block.nested![".react-aria-Header"]!;
    expect(header["min-height"]).toBe("var(--lb-control-h)");
    expect(header.padding).toBe(
      "calc((var(--lb-control-h) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) / 2) calc(var(--lb-control-h) * 3 / 8)",
    );
    expect([header["font-size"], header["font-weight"]]).toEqual([
      "var(--catalog-token-text-sm)",
      "700",
    ]);
    for (const size of ["XS", "S", "L", "XL"])
      expect(rowHeight(size), size).toBe(
        `var(--catalog-token-size-height-${size})`,
      );
  });
});

describe("ADR-295 후속 — S2 고정 sizing 숫자 = 기기 배율 (`scaled` — S2 `size()` · sizing 속성의 숫자)", () => {
  type Rule = {
    sizes: Record<string, Record<string, unknown>>;
    structure?: {
      composition?: {
        containerStyles?: Record<string, string>;
        staticSelectors?: Record<string, Record<string, string>>;
        sizeSelectors?: Record<string, Record<string, Record<string, string>>>;
      };
    };
  };
  const rules = COMPONENT_RULES_TABLE as unknown as Record<string, Rule>;
  const scaledRef = (px: number) => `{length.size.unit*${px}/1}`;
  /** Every size block's `key` is `scaled(<the S2 number of that size>)`. */
  const expectScaled = (
    type: string,
    key: string,
    s2: (size: string) => number,
  ) => {
    for (const [size, block] of Object.entries(rules[type]!.sizes))
      expect(ruleSizeLengthRef(block, key), `${type}.${size}.${key}`).toBe(
        scaledRef(s2(size)),
      );
  };

  it("Table 선택 checkbox 열 = S2 TableView `width={scale === 'medium' ? 40 : 52}` (터치는 × 1.25 아닌 리터럴)", () => {
    const table = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/TableView.tsx",
      ),
      "utf8",
    );
    const column =
      /selectionStyle === 'checkbox' && \(\s*<RACColumn[\s\S]*?width=\{scale === 'medium' \? (\d+) : (\d+)\}\s*minWidth=\{scale === 'medium' \? (\d+) : (\d+)\}/.exec(
        table,
      )!;
    expect(column[1]).toBe(column[3]);
    expect(column[2]).toBe(column[4]);
    expect(
      s2SizeTokens(S2_DEVICE.desktop.scale)["table.selection-column"],
    ).toBe(Number(column[1]));
    expect(s2SizeTokens(S2_DEVICE.touch.scale)["table.selection-column"]).toBe(
      Number(column[2]),
    );
  });

  it("Table 칸 · 머리글 좌우 = S2 `paddingX: 16` · 선택 checkbox 칸 = 시작 16 · 끝 8", () => {
    const table = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/TableView.tsx",
      ),
      "utf8",
    );
    const cellX = Number(
      /const commonCellStyles = \{[\s\S]*?paddingX: (\d+)/.exec(table)![1],
    );
    const columnX = Number(
      /const columnStyles = style\(\{[\s\S]*?paddingX: \{\s*default: (\d+)/.exec(
        table,
      )![1],
    );
    const checkbox =
      /const checkboxCellStyle = style\(\{[\s\S]*?paddingStart: (\d+),\s*paddingEnd: (\d+)/.exec(
        table,
      )!;
    const header =
      /const selectAllCheckboxColumn = style\(\{\s*paddingStart: \{[^}]*?':has\(\[slot="selection"\]\)': (\d+)[\s\S]*?paddingEnd: \{[^}]*?':has\(\[slot="selection"\]\)': (\d+)/.exec(
        table,
      )!;
    const ruleX = (type: string) =>
      (
        COMPONENT_RULES_TABLE as unknown as Record<
          string,
          { sizes: Record<string, { paddingX?: number }> }
        >
      )[type]!.sizes.M!.paddingX;
    expect(ruleX("Cell")).toBe(cellX);
    expect(ruleX("Column")).toBe(columnX);
    expect([Number(checkbox[1]), Number(header[1])]).toEqual([cellX, cellX]);
    expect(Number(checkbox[2])).toBe(CATALOG_SELECTION_PART_PADDING_END);
    expect(Number(header[2])).toBe(CATALOG_SELECTION_PART_PADDING_END);
  });

  it("기기 단위 `{size.unit}` = scale px (desktop 1 · 터치 1.25)", () => {
    expect(s2SizeTokens(S2_DEVICE.desktop.scale).unit).toBe(1);
    expect(s2SizeTokens(S2_DEVICE.touch.scale).unit).toBe(1.25);
  });

  it("ColorSwatch · ColorSwatchPicker swatch = scaled(S2 ColorSwatch size)", () => {
    const s2 = s2SizeTable("ColorSwatch.tsx", /size:\s*\{\s*size:\s*/);
    expectScaled("ColorSwatch", "height", (size) => s2[size]!);
    expectScaled("ColorSwatchPicker", "iconSize", (size) => s2[size]!);
  });

  it("Meter · ProgressBar 막대 두께 · 최대 폭 = scaled(S2 trackStyles · bar-utils maxWidth)", () => {
    const maxWidth = s2Value("bar-utils.ts", /maxWidth: (\d+), \/\//);
    for (const [type, file] of [
      ["Meter", "Meter.tsx"],
      ["ProgressBar", "ProgressBar.tsx"],
    ] as const) {
      const s2 = s2SizeTable(file, /const trackStyles[\s\S]*?height:\s*\{/);
      expectScaled(type, "height", (size) => s2[size]!);
      expectScaled(`${type}Track`, "height", (size) => s2[size]!);
      expectScaled(type, "maxWidth", () => maxWidth);
      const composition = rules[type]!.structure!.composition!;
      for (const size of ["S", "M", "L", "XL"])
        expect(composition.sizeSelectors![size]![".bar"]!.height).toBe(
          scaledRef(s2[size]!),
        );
      expect(composition.staticSelectors![".bar"]!.height).toBe(
        scaledRef(s2.default!),
      );
    }
  });

  it("Slider thumb · 막대 · 행 여백 · 누르는 상자 = scaled(S2 thumb · trackStyling · track)", () => {
    const thumb = s2SizeTable(
      "Slider.tsx",
      /thumbStyle:\s*\{\s*default:\s*\{\s*size:\s*/,
    );
    const bar = s2SizeTable(
      "Slider.tsx",
      /const trackStyling = \{\s*height: \{\s*trackStyle: /,
    );
    const row = s2SizeTable(
      "Slider.tsx",
      /export let track = style\(\{[^}]*?height: \{\s*size: /,
    );
    for (const [size, block] of Object.entries(rules.Slider!.sizes)) {
      const indicator = block.indicator as object;
      expect(ruleSizeLengthRef(indicator, "thumbSize"), size).toBe(
        scaledRef(thumb[size]!),
      );
      expect(ruleSizeLengthRef(indicator, "trackHeight"), size).toBe(
        scaledRef(bar.thin!),
      );
    }
    expectScaled("SliderThumb", "height", (size) => thumb[size]!);
    expectScaled("SliderTrack", "height", (size) => row[size]!);
    expectScaled("SliderTrackBar", "height", () => bar.thin!);
    expectScaled("SliderTrack", "thumbSize", (size) => thumb[size]!);
    // (thick 막대 · precise 손잡이: Canvas `catalogScaledPx` · DOM `catalogDeviceScaledCss` — 같은 S2 숫자.)
    expect(CATALOG_SLIDER_THICK_TRACK.height).toBe(bar.thick);
  });

  it("ProgressCircle 지름 = scaled(S2 wrapper size)", () => {
    const s2 = s2SizeTable(
      "ProgressCircle.tsx",
      /const wrapper[\s\S]*?size:\s*\{/,
    );
    expectScaled("ProgressCircle", "height", (size) =>
      size === "M" ? s2.default! : s2[size]!,
    );
  });

  it("ColorThumb 손잡이 · Illustration 그림 · IllustratedMessage 최대 폭 · 격자 숫자 = scaled(S2)", () => {
    const handle = s2Value("ColorHandle.tsx", /const HANDLE_SIZE = (\d+)/);
    expectScaled("ColorThumb", "height", () => handle);
    const thumb = rules.ColorThumb!.structure!.composition!.containerStyles!;
    expect([thumb.width, thumb.height]).toEqual([
      scaledRef(handle),
      scaledRef(handle),
    ]);
    const art = s2SizeTable(
      "Icon.tsx",
      /const illustrationStyles = style\(\s*\{\s*size: \{\s*size: /,
    );
    expectScaled("Illustration", "height", (size) => art[size]!);
    expectScaled("Illustration", "iconSize", (size) => art[size]!);
    const message = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/IllustratedMessage.tsx",
      ),
      "utf8",
    );
    const vertical = Number(/vertical: (\d+),/.exec(message)![1]);
    const horizontal = Number(/horizontal: (\d+) \/\//.exec(message)![1]);
    const css = JSON.stringify(rules.IllustratedMessage!.structure);
    for (const px of [vertical, horizontal, 12, 8, 4])
      expect(css, String(px)).toContain(scaledRef(px));
    expect(css).not.toMatch(/"(380|528|12|8|4)px"/);
  });

  it("Table 칸 최소 높이 (density) · Tree 행 = scaled(S2 cell minHeight · TreeView row)", () => {
    const source = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/TableView.tsx",
      ),
      "utf8",
    );
    const cell =
      /const cell = style<[\s\S]*?minHeight: \{\s*default: (\d+),\s*density: \{\s*compact: (\d+),\s*spacious: (\d+)/.exec(
        source,
      )!;
    const s2 = {
      regular: Number(cell[1]),
      compact: Number(cell[2]),
      spacious: Number(cell[3]),
    };
    const densities = (
      COMPONENT_RULES_TABLE as unknown as Record<
        string,
        { densities: Record<string, object> }
      >
    ).Cell!.densities;
    for (const [density, px] of Object.entries(s2))
      expect(ruleSizeLengthRef(densities[density]!, "minHeight"), density).toBe(
        scaledRef(px),
      );
    const row = s2Value(
      "TreeView.tsx",
      /display: 'flex',\s*height: (\d+),\s*width: 'full'/,
    );
    expectScaled("Tree", "height", () => row);
    expectScaled("TreeItem", "height", () => row);
  });

  it("Toast 최소 높이 · ColorArea 상자 = scaled(S2)", () => {
    const toast = s2Value(
      "Toast.tsx",
      /borderRadius: 'lg',\s*minHeight: (\d+)/,
    );
    expectScaled("Toast", "minHeight", () => toast);
    const area = s2Value("ColorArea.tsx", /size: (\d+),\s*minSize/);
    expectScaled("ColorArea", "height", () => area);
    const box = rules.ColorArea!.structure!.composition!.containerStyles!;
    expect([box.width, box.height]).toEqual([scaledRef(area), scaledRef(area)]);
  });
});

describe("ADR-295 후속 — S2 와 다르게 남은 고정 치수 (S2 1.8.1 소스 대조)", () => {
  type Block = Record<string, unknown> & {
    indicator?: { strokeWidth?: number };
  };
  type Rule = {
    sizes: Record<string, Block>;
    containerStyles?: Record<string, string>;
    structure?: {
      composition?: {
        containerStyles?: Record<string, string>;
        rootSelectors?: Record<string, { styles: Record<string, string> }>;
        containerVariants?: Record<
          string,
          Record<
            string,
            {
              styles?: Record<string, string>;
              nested?: Array<{
                selector: string;
                styles: Record<string, string>;
              }>;
            }
          >
        >;
      };
    };
  };
  const rules = COMPONENT_RULES_TABLE as unknown as Record<string, Rule>;
  const scaledRef = (px: number) => `{length.size.unit*${px}/1}`;

  it("ProgressCircle 선 굵기 = S2 strokeWidth (S 2 · M 3 · L 4) — 숫자 그대로 (pxToRem, 터치 불변)", () => {
    const m = s2Value("ProgressCircle.tsx", /let strokeWidth = (\d+);/);
    const s = s2Value(
      "ProgressCircle.tsx",
      /size === 'S'\) \{\s*strokeWidth = (\d+)/,
    );
    const l = s2Value(
      "ProgressCircle.tsx",
      /size === 'L'\) \{\s*strokeWidth = (\d+)/,
    );
    const sizes = rules.ProgressCircle!.sizes;
    expect({
      S: sizes.S!.indicator?.strokeWidth,
      M: sizes.M!.indicator?.strokeWidth,
      L: sizes.L!.indicator?.strokeWidth,
    }).toEqual({ S: s, M: m, L: l });
  });

  it("ColorThumb 포커스 = scaled(S2 ColorHandle isFocusVisible)", () => {
    const focus = s2Value("ColorHandle.tsx", /isFocusVisible: (\d+)/);
    // (ADR-297 Phase 3c: the thumb's own state — its state tree)
    const trees = (
      COMPONENT_RULES_TABLE as unknown as Record<
        string,
        { structure?: { stateStyles?: Record<string, unknown> } }
      >
    ).ColorThumb!.structure!.stateStyles!;
    const focused = (property: string) =>
      evaluateConditionTree(trees[property] as never, { isFocusVisible: true });
    expect([focused("width"), focused("height")]).toEqual([
      scaledRef(focus),
      scaledRef(focus),
    ]);
  });

  it("ColorSlider 가로 폭 · 세로 높이 · 트랙 두께 = scaled(S2 ColorSlider)", () => {
    const width = s2Value(
      "ColorSlider.tsx",
      /width: \{\s*orientation: \{\s*horizontal: (\d+)/,
    );
    const height = s2Value(
      "ColorSlider.tsx",
      /height: \{\s*orientation: \{\s*vertical: (\d+)/,
    );
    const track = s2Value(
      "ColorSlider.tsx",
      /horizontal: 'full',\s*vertical: (\d+)/,
    );
    const rule = rules.ColorSlider!;
    const composition = rule.structure!.composition!;
    // (Canvas 상자 = top-level containerStyles, 생성 CSS = composition — 둘 다 같은 폭.)
    expect(rule.containerStyles!.width).toBe(scaledRef(width));
    expect(composition.containerStyles!.width).toBe(scaledRef(width));
    expect(composition.containerStyles!["max-width"]).toBeUndefined();
    const orientation = composition.containerVariants!.orientation!;
    expect(orientation.vertical!.styles!.height).toBe(scaledRef(height));
    const trackOf = (value: string) =>
      orientation[value]!.nested!.find(
        (n) => n.selector === ".react-aria-SliderTrack",
      )!.styles;
    expect(trackOf("horizontal").height).toBe(scaledRef(track));
    expect(trackOf("vertical").width).toBe(scaledRef(track));
  });

  it("ColorWheel 기본 지름 · 고리 = S2 (inline px — 터치 불변)", () => {
    expect(catalogColorWheelDiameter(undefined)).toBe(
      s2Value("ColorWheel.tsx", /let \{size = (\d+)\}/),
    );
    expect(CATALOG_COLOR_WHEEL_TRACK).toBe(
      s2Value("ColorWheel.tsx", /let thickness = (\d+);/),
    );
  });

  it("Tree 펼침 버튼 열 = S2 expandButton 40 + 단계 들여쓰기 --indent 16 (`Tree.css` desktop · DOM inline 기기 식 · Canvas `catalogScaledPx`)", () => {
    const button = s2Value(
      "TreeView.tsx",
      /const expandButton = style<[\s\S]*?height: (\d+),\s*width: \1,/,
    );
    const indent = s2Value(
      "TreeView.tsx",
      /'--indent': \{\s*type: 'width',\s*value: (\d+)/,
    );
    expect(catalogTreeChevronBox(1)).toEqual({ width: button, indent: 0 });
    expect(catalogTreeChevronBox(3)).toEqual({
      width: button + 2 * indent,
      indent: 2 * indent,
    });
    const sheet = readFileSync(
      resolve(
        __dirname,
        "../../../../../../packages/shared/src/components/styles/generated/Tree.css",
      ),
      "utf8",
    );
    expect(sheet).toContain(
      `width: calc(${button}px + (var(--tree-item-level) - 1) * ${indent}px);`,
    );
  });

  it("Toast 최대 폭 = scaled(S2 toastStyle --maxWidth)", () => {
    const max = s2Value(
      "Toast.tsx",
      /'--maxWidth': \{\s*type: 'maxWidth',\s*value: (\d+)/,
    );
    for (const [size, block] of Object.entries(rules.Toast!.sizes))
      expect(ruleSizeLengthRef(block, "maxWidth"), size).toBe(scaledRef(max));
  });

  it("ColorArea 최소 크기 = scaled(S2 minSize)", () => {
    const min = s2Value("ColorArea.tsx", /minSize: (\d+)/);
    const box = rules.ColorArea!.structure!.composition!.containerStyles!;
    expect([box["min-width"], box["min-height"]]).toEqual([
      scaledRef(min),
      scaledRef(min),
    ]);
  });

  it("picker 항목 = S2 `listboxItem({size})` — Select · ComboBox 크기가 ListBox 를 지나 항목에 (control 높이 · 중앙 여백)", () => {
    const s2 = readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src/Picker.tsx",
      ),
      "utf8",
    );
    expect(s2).toMatch(/className=\{listbox\(\{size\}\)\}/);
    expect(s2).toMatch(/listboxItem\(\{\.\.\.renderProps, size, isLink\}/);
    for (const picker of ["Select", "ComboBox"])
      expect(CATALOG_SIZE_PROPAGATION[picker], picker).toContain("ListBox");
    expect(CATALOG_SIZE_PROPAGATION.ListBox).toEqual(["ListBoxItem"]);
    expect(CATALOG_SIZE_PASS_THROUGH.has("Popover")).toBe(true);
    expect(CATALOG_SIZE_PASS_THROUGH.has("ListBoxSection")).toBe(true);
    const item = rules.ListBoxItem!.sizes;
    for (const size of SIZES) {
      expect(Object.keys(rules.ListBox!.sizes), "ListBox").toContain(size);
      expect(item[size]!.minHeight, size).toBe(`{size.height.${size}}`);
      const line =
        (oracle.tokens.controlSize.md as Record<string, number>)[size]! -
        s2LineHeight(
          (
            s2TypographyTokens(S2_FONT_SIZE_BASE) as unknown as Record<
              string,
              number
            >
          )[String(item[size]!.fontSize).slice("{typography.".length, -1)]!,
        );
      expect(item[size]!.paddingY, size).toBe(line / 2);
    }
    // 사용자 picker 팝오버 안 항목: 최소 높이 = 목록 크기의 control 높이 (빌더 picker 는 제외 — [data-catalog-id]).
    const popover = (
      rules.ListBox!.structure!.composition!.rootSelectors as unknown as Record<
        string,
        { nested?: Record<string, Record<string, string>> }
      >
    )["&[data-catalog-id]:is(.react-aria-Popover *)"]!.nested![
      ".react-aria-ListBoxItem"
    ]!;
    expect(popover["min-height"]).toBe("var(--lb-control-h)");
  });

  // 2026-11-09 사용자 「select · combobox 팝오버 목록 padding 이 각각 다르다」: Select 는 picker
  //   externalStyles 의 목록 여백 (8), ComboBox 는 ListBox 의 inPopover 가지 (4) 를 읽었다.
  it('picker 목록 여백 = S2 `padding: 8` (Popover `padding="none"`) — Select · ComboBox 가 ListBox 의 한 값', () => {
    for (const file of ["Picker.tsx", "ComboBox.tsx"]) {
      const s2 = readFileSync(
        resolve(
          __dirname,
          "../../../../node_modules/@react-spectrum/s2/src",
          file,
        ),
        "utf8",
      );
      expect(s2, file).toMatch(/padding="none"/);
      expect(s2, file).toMatch(/layoutOptions=\{\{[^}]*padding: 8,/);
    }
    const inPopover = (
      COMPONENT_RULES_TABLE.ListBox!.structure as unknown as {
        stateStyles: Record<string, { inPopover: unknown }>;
      }
    ).stateStyles.padding!.inPopover;
    expect(inPopover).toBe("var(--spacing-sm)");
    expect(spacing.sm).toBe(8);
    // picker 는 목록 여백을 다시 적지 않는다 (한 곳 — ListBox rule).
    for (const picker of ["Select", "ComboBox"]) {
      const blocks = (
        rules[picker]!.structure!.composition as unknown as {
          externalStyles: Array<{
            nested?: Array<{
              selector: string;
              styles: Record<string, string>;
            }>;
          }>;
        }
      ).externalStyles;
      for (const block of blocks)
        for (const nested of block.nested ?? [])
          expect(
            Object.keys(nested.styles).filter((key) =>
              key.startsWith("padding"),
            ),
            `${picker} ${nested.selector}`,
          ).toEqual([]);
    }
  });

  it("ColorSwatch 기본 모서리 = S2 `rounding` 기본 default (sm) · picker 의 크기 = 견본 크기 · picker 견본 = none", () => {
    const read = (file: string) =>
      readFileSync(
        resolve(
          __dirname,
          "../../../../node_modules/@react-spectrum/s2/src",
          file,
        ),
        "utf8",
      );
    expect(read("ColorSwatch.tsx")).toMatch(
      /rounding = ctx\?\.rounding \|\| 'default'/,
    );
    expect(read("ColorSwatch.tsx")).toMatch(
      /rounding: \{\s*default: 'sm',\s*none: 'none',\s*full: 'full'/,
    );
    expect(read("ColorSwatchPicker.tsx")).toMatch(/rounding = 'none'/);
    expect(read("ColorSwatchPicker.tsx")).toMatch(
      /InternalColorSwatchContext\.Provider value=\{\{useWrapper, size, rounding\}\}/,
    );
    for (const size of Object.values(rules.ColorSwatch!.sizes))
      expect(size.borderRadius).toBe("{radius.sm}");
    expect(CATALOG_SIZE_PROPAGATION.ColorSwatchPicker).toEqual(["ColorSwatch"]);
    expect(CATALOG_SIZE_PASS_THROUGH.has("ColorSwatchPickerItem")).toBe(true);
  });
});

/**
 * ADR-314 Phase 3 (HC4) — S2 Skeleton's loading look (`rule/skeletonLook.ts`) against the installed
 * source: `Skeleton.tsx` `loadingStyle` · `SkeletonText` · `useLoadingAnimation` and
 * `StatusLight.tsx` `isSkeleton`. The colors are alias rows (tone steps — `colorAliases.ts`).
 */
describe("ADR-314 Skeleton loading look = S2 1.8.2", () => {
  const s2 = (file: string) =>
    readFileSync(
      resolve(
        __dirname,
        "../../../../node_modules/@react-spectrum/s2/src",
        file,
      ),
      "utf8",
    ).replace(/\s+/g, " ");

  it("gradient · size · corner · animation", () => {
    const source = s2("Skeleton.tsx");
    const look = CATALOG_SKELETON_LOOK;
    expect(source).toContain(
      `linear-gradient(to right, \${color('gray-100')} ${look.stops[0]}%, light-dark(\${color('gray-25')}, \${color('gray-300')}), \${color('gray-100')} ${look.stops[1]}%)`,
    );
    expect(source).toContain(`background-size: ${look.backgroundSize};`);
    expect(source).toContain("* { visibility: hidden; }");
    expect(source).toContain("boxDecorationBreak: 'clone', borderRadius: 'sm'");
    expect(look.radius).toBe("{radius.sm}");
    expect(source).toContain(
      `[{backgroundPosition: '${look.animation.from}'}, {backgroundPosition: '${look.animation.to}'}], { duration: ${look.animation.durationMs}, iterations: Infinity, easing: '${look.animation.easing}' }`,
    );
    expect(source).toContain("animationRef.current.startTime = 0;");
    expect(s2("StatusLight.tsx")).toContain("isSkeleton: 'gray-200'");
  });

  it("the colors are the gray steps S2 names", () => {
    expect(COLOR_ALIASES.skeleton).toMatchObject({
      axis: "tone",
      light: 100,
      dark: 100,
    });
    expect(COLOR_ALIASES["skeleton-highlight"]).toMatchObject({
      axis: "tone",
      light: 25,
      dark: 300,
    });
    expect(COLOR_ALIASES["skeleton-status-light"]).toMatchObject({
      axis: "tone",
      light: 200,
      dark: 200,
    });
    expect(CATALOG_SKELETON_LOOK.fill).toBe("{color.skeleton}");
    expect(CATALOG_SKELETON_LOOK.highlight).toBe("{color.skeleton-highlight}");
    expect(CATALOG_SKELETON_LOOK.statusLight).toBe(
      "{color.skeleton-status-light}",
    );
  });
});

/**
 * static 색 토큰 (2026-12-05) — S2 `transparent-overlay-N` 은 바탕에 따라 흰색 · 검정을 고르고 α 는 두 tone 모두
 * `transparent-white-N` 의 것이다 (`style/tokens.ts` `generateOverlayColorScale`). 저장소는 그 α 를
 * `S2_STATIC_OVERLAY_ALPHA` 한 표에 두고 `{color.static-white-N}` · `{color.static-black-N}` 상수 토큰과 Meter ·
 * ProgressBar 의 `staticAlpha` 가 그 표를 읽는다. DOM 변수 `--static-*` 는 테마 resolver 가 다른 색과 같이 싣는다
 * (`themeCssVarsCoverSkia.static.test.ts` · `themeColorParity.browser.test.ts` 가 모든 색 키를 본다).
 */
describe("static 색 토큰 = S2 `transparent-overlay-N` (설치본)", () => {
  const theme = readFileSync(
    resolve(
      __dirname,
      "../../../../node_modules/@react-spectrum/s2/style/dist/spectrum-theme.mjs",
    ),
    "utf8",
  );
  const s2Alpha = (step: number) =>
    Number(
      new RegExp(
        `"transparent-white-${step}": "rgba\\(255, 255, 255, ([\\d.]+)\\)"`,
      ).exec(theme)![1],
    );
  const steps = Object.keys(S2_STATIC_OVERLAY_ALPHA).map(Number);
  const hex = (channel: string, alpha: number) =>
    `#${channel.repeat(3)}${Math.round(alpha * 255)
      .toString(16)
      .padStart(2, "0")}`;

  it("α 표 = 설치본 `transparent-white-N`", () => {
    expect(steps).toEqual([100, 200, 300, 400, 800, 900]);
    for (const step of steps)
      expect([step, S2_STATIC_OVERLAY_ALPHA[step as 100]]).toEqual([
        step,
        s2Alpha(step),
      ]);
  });

  it("토큰 값 — light · dark 같은 상수, 두 tone 같은 α", () => {
    const colors = [lightColors, darkColors] as readonly Record<
      string,
      string
    >[];
    for (const step of steps) {
      const alpha = S2_STATIC_OVERLAY_ALPHA[step as 100];
      for (const map of colors) {
        expect(map[`static-white-${step}`]).toBe(hex("ff", alpha));
        expect(map[`static-black-${step}`]).toBe(hex("00", alpha));
      }
    }
  });

  it("Meter · ProgressBar 의 static 칠 α = track 300 · fill 900 (S2 `bar-utils.ts` · `Meter.tsx` · `ProgressBar.tsx`)", () => {
    const alphas = (type: string) =>
      Object.values(
        (
          COMPONENT_RULES_TABLE as unknown as Record<
            string,
            { variants: Record<string, { staticAlpha?: number }> }
          >
        )[type]!.variants,
      ).map((variant) => variant.staticAlpha);
    for (const type of ["MeterTrack", "ProgressBarTrack"])
      expect(new Set(alphas(type))).toEqual(
        new Set([S2_STATIC_OVERLAY_ALPHA[300]]),
      );
    for (const type of ["MeterFill", "ProgressBarFill"])
      expect(new Set(alphas(type))).toEqual(
        new Set([S2_STATIC_OVERLAY_ALPHA[900]]),
      );
  });
});

/**
 * ADR-344 Phase 3 — 채움 위 전경 역할 (`on-accent-fill` → `--fg-on-accent-fill`) 과 달력 선택 칸 rule.
 * 기대값: 달력 변경 전후 값은 breakdown §3 「달력 선택 칸」 의 측정표 (변경 전 resolver 로 잰 값 — 이 코드의 출력으로
 * 정답을 만들지 않는다), 글자 대비 4.5 는 WCAG 수식.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { createThemeDefinition } from "../../theme/themesCollection";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import { NEUTRAL_PRESETS } from "../document/types";
import { evaluateConditionTree } from "../rule/conditionTree";
import { contrastRatio } from "../runtime/accentContrast";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import { loadThemeLadders } from "../runtime/themeLadders";
import type { TokensSnapshot } from "../../types/catalog-style.types";

const TINTS = [
  "red",
  "orange",
  "yellow",
  "green",
  "turquoise",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "pink",
] as const;

const color = (value: string) => ({
  type: "color" as const,
  value,
  source: "user-defined" as const,
});

function snap(
  tint: string,
  neutral: string,
  adaptive: boolean,
  tokens: TokensSnapshot = {},
) {
  const t = createThemeDefinition("adr344-roles", "roles", undefined, tokens);
  t.preset = {
    ...t.preset,
    tint,
    neutral,
    ...(adaptive && { colorModel: "adaptive-v1" }),
  } as typeof t.preset;
  return resolveThemeSnapshot(t, {
    baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
  });
}
type Snapshot = ReturnType<typeof snap>;

const cssVar = (s: Snapshot, name: string, mode: "light" | "dark") =>
  s.cssVars.find((v) => v.name === name && v.isDark === (mode === "dark"))
    ?.value;
const varName = (value: unknown) =>
  /^var\((--[a-z0-9-]+)\)$/.exec(String(value))?.[1];

type Rule = {
  partStateStyles: Record<string, Record<string, unknown>>;
};
const rules = COMPONENT_RULES_TABLE as unknown as Record<string, Rule>;
const cellOf = (type: "Calendar" | "RangeCalendar") =>
  rules[type].partStateStyles["& .react-aria-CalendarCell%"]!;
const afterOf = (type: "Calendar" | "RangeCalendar") =>
  rules[type].partStateStyles["& .react-aria-CalendarCell%::after"]!;
const at = (tree: unknown, conditions: Record<string, boolean>) =>
  evaluateConditionTree(tree as never, conditions as never);

/** Calendar 선택 칸의 상태별 (면 변수, 글자 변수) — rule 의 조건 트리를 평가한 값. */
const STATES = {
  rest: { isSelected: true },
  hover: { isSelected: true, isHovered: true },
  pressed: { isSelected: true, isPressed: true },
  focus: { isSelected: true, isFocusVisible: true },
  invalid: { isSelected: true, isInvalid: true },
  "invalid hover": { isSelected: true, isInvalid: true, isHovered: true },
  "invalid pressed": { isSelected: true, isInvalid: true, isPressed: true },
  "invalid focus": { isSelected: true, isInvalid: true, isFocusVisible: true },
} as const;

beforeAll(async () => {
  await loadThemeLadders();
});

describe("ADR-344 Phase 3 — `on-accent-fill` 역할", () => {
  it("두 모델 · 두 모드의 cssVars 에 `--fg-on-accent-fill` 이 나간다", () => {
    for (const adaptive of [false, true])
      for (const mode of ["light", "dark"] as const) {
        const s = snap("blue", "neutral", adaptive);
        expect(s.colors[mode]["on-accent-fill"], `${adaptive} ${mode}`).toMatch(
          /^#[0-9a-f]{6}$/,
        );
        expect(cssVar(s, "--fg-on-accent-fill", mode)).toBe(
          s.colors[mode]["on-accent-fill"],
        );
      }
  });

  it("새 모델 — 흑백 선택이 변수에 닿는다 (Green Light 는 검정, Blue 는 흰색)", () => {
    const green = snap("green", "neutral", true);
    expect(cssVar(green, "--fg-on-accent-fill", "light")).toBe("#000000");
    expect(cssVar(green, "--fg-on-accent-fill", "dark")).toBe("#000000");
    const blue = snap("blue", "neutral", true);
    expect(cssVar(blue, "--fg-on-accent-fill", "light")).toBe("#ffffff");
    expect(cssVar(blue, "--fg-on-accent-fill", "dark")).toBe("#ffffff");
    // 공유 `on-accent` (선택 행 · Badge) 는 그대로 흰색이다 — 전역 반전 없음
    expect(green.colors.light["on-accent"]).toBe("#ffffff");
  });

  it("직접 지정한 `on-accent-fill` 이 `on-accent` 보다 먼저 전경이 된다", () => {
    const s = snap("blue", "neutral", true, {
      "color.on-accent": color("#ffffff"),
      "color.on-accent-fill": color("#001122"),
    });
    for (const mode of ["light", "dark"] as const)
      expect(s.colors[mode]["on-accent-fill"]).toBe("#001122");
    // 공유 `on-accent` 는 자기 값
    expect(s.colors.light["on-accent"]).toBe("#ffffff");
  });

  it("명시 `on-accent` 는 채움 전경으로 전파된다 (기존 모델)", () => {
    const s = snap("green", "neutral", false, {
      "color.on-accent": color("#112233"),
    });
    expect(s.colors.light["on-accent-fill"]).toBe("#112233");
    expect(s.colors.dark["on-accent-fill"]).toBe("#112233");
  });
});

describe("ADR-344 — `accent-fill` 면을 쓰는 모든 소비자의 글자는 `on-accent-fill` 이다", () => {
  // Phase 3 판독: 달력만 연결하고 Button 계열이 `on-accent` (흰색) 에 남아 새 모델의 Green · Yellow · Orange 채움 위에
  // 대비 4.5 미만 글자가 그려졌다. 채움 면을 쓰는 rule 은 글자도 같은 쌍으로 읽는다.
  for (const type of ["Button", "LinkButton", "ActionButton", "ToggleButton"]) {
    it(`${type}: 글자 leaf 에 \`{color.on-accent}\` 가 없고 \`{color.on-accent-fill}\` 가 있다`, () => {
      const text = JSON.stringify(
        (COMPONENT_RULES_TABLE as unknown as Record<string, unknown>)[type],
      );
      expect(text).toContain("{color.accent-fill}");
      expect(text).toContain("{color.on-accent-fill}");
      expect(text).not.toContain("{color.on-accent}");
    });
  }

  it("새 모델 Green Light 의 채움 위 글자는 검정이고 흰 글자 대비는 4.5 미만이다 (이 쌍이 필요한 이유)", () => {
    const s = snap("green", "neutral", true);
    const fill = s.colors.light["accent-fill"]!;
    expect(s.colors.light["on-accent-fill"]).toBe("#000000");
    expect(contrastRatio(fill, "#ffffff")).toBeLessThan(4.5);
    expect(
      contrastRatio(fill, s.colors.light["on-accent-fill"]!),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("ADR-344 Decision 4 — 달력 선택 칸은 S2 와 같은 단의 버튼 계열 역할", () => {
  it("rule 의 상태별 면 · 글자가 정해진 역할을 가리킨다", () => {
    const want = {
      rest: ["--accent-fill", "--fg-on-accent-fill"],
      hover: ["--accent-fill-hover", "--fg-on-accent-fill"],
      pressed: ["--accent-fill-hover", "--fg-on-accent-fill"],
      focus: ["--accent-fill-hover", "--fg-on-accent-fill"],
      invalid: ["--negative-fill", "--fg-on-negative"],
      "invalid hover": ["--negative-fill-hover", "--fg-on-negative"],
      "invalid pressed": ["--negative-fill-hover", "--fg-on-negative"],
      "invalid focus": ["--negative-fill-hover", "--fg-on-negative"],
    } as const;
    for (const [name, conditions] of Object.entries(STATES)) {
      const cell = cellOf("Calendar");
      expect(
        [
          varName(at(cell.background, conditions)),
          varName(at(cell.color, conditions)),
        ],
        name,
      ).toEqual(want[name as keyof typeof want]);
    }
  });

  it("오늘 표시 (::after) 는 그 칸의 글자 역할 — Calendar · RangeCalendar 시작 · 끝", () => {
    const calendar = afterOf("Calendar").background;
    expect(varName(at(calendar, { isToday: true, isSelected: true }))).toBe(
      "--fg-on-accent-fill",
    );
    expect(
      varName(
        at(calendar, { isToday: true, isSelected: true, isInvalid: true }),
      ),
    ).toBe("--fg-on-negative");
    const range = afterOf("RangeCalendar").background;
    for (const end of ["isSelectionStart", "isSelectionEnd"]) {
      expect(
        varName(at(range, { isToday: true, isSelected: true, [end]: true })),
      ).toBe("--fg-on-accent-fill");
      expect(
        varName(
          at(range, {
            isToday: true,
            isSelected: true,
            [end]: true,
            isInvalid: true,
          }),
        ),
      ).toBe("--fg-on-negative");
    }
    // 범위 가운데 띠 위의 오늘 표시는 그대로
    expect(varName(at(range, { isToday: true, isSelected: true }))).toBe(
      "--accent",
    );
  });

  it("RangeCalendar 의 시작 · 끝 칸도 같은 단이고, 수동 시트에는 상태 칠이 남지 않는다", () => {
    const cell = cellOf("RangeCalendar");
    for (const end of ["isSelectionStart", "isSelectionEnd"])
      for (const [name, conditions] of Object.entries(STATES)) {
        const state = { ...conditions, [end]: true };
        const calendar = cellOf("Calendar");
        expect(
          [varName(at(cell.background, state)), varName(at(cell.color, state))],
          `${end} ${name}`,
        ).toEqual([
          varName(at(calendar.background, conditions)),
          varName(at(calendar.color, conditions)),
        ]);
      }
    // 범위 가운데 날짜는 원이 없다 (투명 · 보통 글자) — 시작 · 끝만 채워진다
    expect(at(cell.background, { isSelected: true })).toBe("transparent");
    expect(varName(at(cell.color, { isSelected: true }))).toBe("--fg");
    const sheet = readFileSync(
      new URL("../../components/styles/RangeCalendar.css", import.meta.url),
      "utf8",
    );
    expect(sheet).not.toMatch(/background:|color:/);
  });

  it("기존 기본 조합 (Blue · Neutral) 의 선택 칸 값이 변경 전후 측정표와 같다", () => {
    // breakdown §3: Light 선택 칸은 그대로 `#3b63fb`, Dark `#4069fd` → `#345bf8`, hover (혼합식 → 역할) Light
    // `#3254d5` → `#274dea` · Dark `#3659d7` → `#2549e5`, 선택 + invalid Light 그대로 `#d73220` · Dark `#fc432e` → `#cd2e1d`
    const s = snap("blue", "neutral", false);
    const paint = (mode: "light" | "dark", state: keyof typeof STATES) =>
      cssVar(
        s,
        varName(at(cellOf("Calendar").background, STATES[state]))!,
        mode,
      );
    expect(paint("light", "rest")).toBe("#3b63fb");
    expect(paint("dark", "rest")).toBe("#345bf8");
    expect(paint("light", "hover")).toBe("#274dea");
    expect(paint("dark", "hover")).toBe("#2549e5");
    expect(paint("light", "invalid")).toBe("#d73220");
    expect(paint("dark", "invalid")).toBe("#cd2e1d");
  });

  it("두 모델 전수 — 선택 칸 여덟 상태의 글자 대비가 4.5 이상이다", () => {
    for (const adaptive of [false, true])
      for (const tint of TINTS)
        for (const neutral of NEUTRAL_PRESETS) {
          const s = snap(tint, neutral, adaptive);
          for (const mode of ["light", "dark"] as const)
            for (const [name, conditions] of Object.entries(STATES)) {
              const cell = cellOf("Calendar");
              const range = cellOf("RangeCalendar");
              const rangeState = { ...conditions, isSelectionStart: true };
              expect(
                [at(range.background, rangeState), at(range.color, rangeState)],
                `${tint}/${neutral} ${mode} ${name} range`,
              ).toEqual([
                at(cell.background, conditions),
                at(cell.color, conditions),
              ]);
              const face = cssVar(
                s,
                varName(at(cell.background, conditions))!,
                mode,
              )!;
              const text = cssVar(
                s,
                varName(at(cell.color, conditions))!,
                mode,
              )!;
              expect(
                contrastRatio(face, text),
                `${adaptive ? "adaptive" : "legacy"} ${tint}/${neutral} ${mode} ${name}`,
              ).toBeGreaterThanOrEqual(4.5);
            }
        }
  });

  it("새 모델 — 선택 칸의 휴지 면은 다섯 배경과 바깥 대비 3 이상이다 (채움 규칙 그대로)", () => {
    for (const tint of TINTS)
      for (const neutral of NEUTRAL_PRESETS) {
        const s = snap(tint, neutral, true);
        for (const mode of ["light", "dark"] as const) {
          const face = cssVar(
            s,
            varName(at(cellOf("Calendar").background, STATES.rest))!,
            mode,
          )!;
          for (const bg of [
            "page-background",
            "base",
            "layer-1",
            "layer-2",
            "elevated",
          ])
            expect(
              contrastRatio(face, s.colors[mode][bg]!),
              `${tint}/${neutral} ${mode} ${bg}`,
            ).toBeGreaterThanOrEqual(3);
        }
      }
  });
});

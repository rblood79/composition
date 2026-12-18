import { describe, expect, it } from "vitest";

import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";

/**
 * 트리거 아이콘 크기 = **아이콘 스케일** 단일 SSOT 회귀 방지 (2026-07-14, 사용자 적발).
 *
 * **배경**: DatePicker/DateRangePicker 의 트리거 버튼(`.react-aria-Button`)만 크기를
 * **typography 토큰**(`--text-xl` 등)으로 지정하고 있었다. 폰트 크기 스케일은 아이콘 박스
 * 스케일이 아니다 — `--text-xl`=20 / `--text-2xl`=24 / `--text-3xl`=30 이라 Skia 가 쓰는
 * `SelectIcon.sizes[*].iconSize`(18/22/28) 와 **md/lg/xl 전부 어긋났다**.
 * 실측(md): DOM 버튼 **20** vs Skia SelectIcon **18** → 2px 비대칭 + 그만큼 DateInput 폭도
 * 밀림(310 vs 308).
 *
 * Select 는 처음부터 `.select-chevron` 을 **px 아이콘 스케일**(14/16/18/22/28)로 지정해
 * 정합이었다 — DatePicker/DateRangePicker 만 예외였다. 세 곳을 같은 스케일로 통일.
 *
 * **불변식**:
 *  1. dp-btn / drp-btn / select-chevron 의 size 별 값이 **동일**하다.
 *  2. (2026-11-13 삭제: field rule 의 `sizes[*].iconSize` — 버튼 안 glyph 에 닿지 않는 죽은 값이었다.
 *     glyph 크기는 field rule 의 `.react-aria-Button .react-aria-Icon svg` delegation 이 정한다.)
 *  3. 어느 것도 `var(--text-*)` (typography 토큰) 을 크기로 쓰지 않는다.
 */

/**
 * delegation 블록에서 prefix 로 찾아 `size → CSS 변수 값` 맵 추출.
 *
 * `cssVar` 를 명시로 받는다 — 트리거 아이콘 크기를 담는 변수명이 컴포넌트마다 다르다
 * (DatePicker: `--dp-btn-width`/`-height` 2축 / Select: `--select-chevron-size` 1개).
 */
function delegationSizes(
  type: string,
  prefix: string,
  cssVar: string,
): Record<string, string> {
  const rule = COMPONENT_RULES_TABLE[type] as
    | {
        structure?: {
          composition?: { delegation?: Array<Record<string, unknown>> };
        };
      }
    | undefined;
  const entry = rule?.structure?.composition?.delegation?.find(
    (d) => d.prefix === prefix,
  );
  const variables = (entry?.variables ?? {}) as Record<
    string,
    Record<string, string>
  >;
  const out: Record<string, string> = {};
  for (const [size, vars] of Object.entries(variables)) {
    const v = vars[cssVar];
    if (v !== undefined) out[size] = v;
  }
  return out;
}

describe("트리거 아이콘 크기 — 아이콘 스케일 단일 SSOT", () => {
  // ADR-253: field 안 버튼은 FieldButton 원본의 instance 다 (ComboBox · DatePicker · DateRangePicker). glyph
  //   는 그 안의 Icon 노드이고 크기는 Button rule 의 glyph 단계다 — 부모 rule 에는 버튼 **상자** 크기만
  //   남는다. 세 부모가 같은 상자 단계를 쓴다 — S2 field 버튼 (`{size.field-button.<S>}`, ADR-295 Phase 3c-2:
  //   ComboBox · DatePicker `inputButton` S 16 · M 20 · L 24 · XL 32, 터치 × 1.25).
  const FIELD_BUTTON_BOX: Record<string, string> = Object.fromEntries(
    ["XS", "S", "M", "L", "XL"].map((size) => [
      size,
      `var(--catalog-token-size-field-button-${size})`,
    ]),
  );
  const targets = [
    { type: "ComboBox", prefix: "combo-btn", vars: ["--combo-btn-size"] },
    { type: "DatePicker", prefix: "dp-btn", vars: ["--dp-btn-size"] },
    { type: "DateRangePicker", prefix: "drp-btn", vars: ["--drp-btn-size"] },
    { type: "NumberField", prefix: "nf-btn", vars: ["--nf-btn-size"] },
    { type: "TextField", prefix: "tf-btn", vars: ["--tf-btn-size"] },
  ] as const;
  // (2026-12-18: the square is the Button rule's — its `field-button` `sm-<size>` block, which the
  //  FieldButton origin's own sample and every field read — not each field's delegation.)
  const fieldButtonBlocks = (
    COMPONENT_RULES_TABLE.Button as unknown as {
      containerVariants: Record<
        string,
        Record<string, { styles: Record<string, string> }>
      >;
    }
  ).containerVariants["field-button"]!;

  it("Button 규칙의 field-button sm 블록이 S2 field 버튼 정사각 토큰을 준다", () => {
    for (const [size, box] of Object.entries(FIELD_BUTTON_BOX)) {
      const styles = fieldButtonBlocks[`sm-${size}`]!.styles;
      expect([styles.width, styles.height]).toEqual([box, box]);
      expect([styles["min-width"], styles["min-height"]]).toEqual(["0", "0"]);
    }
  });

  it.each(targets)(
    "$type($prefix) 위임은 버튼 상자 크기를 따로 지정하지 않는다",
    ({ type, prefix, vars }) => {
      for (const cssVar of vars)
        expect(delegationSizes(type, prefix, cssVar)).toEqual({});
    },
  );

  it("typography 토큰(var(--text-*))을 버튼 상자 크기로 쓰지 않는다", () => {
    const violations: string[] = [];
    for (const [kind, block] of Object.entries(fieldButtonBlocks))
      for (const key of ["width", "height"])
        if (block.styles[key]?.includes("--text-"))
          violations.push(`${kind}.${key} = ${block.styles[key]}`);
    expect(violations).toEqual([]);
  });
});

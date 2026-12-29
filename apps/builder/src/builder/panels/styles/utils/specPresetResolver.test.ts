// specPresetResolver.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import {
  resolveSpecPreset,
  resolveAppearanceSpecPreset,
  resolveStylePanelCatalogPaint,
  resolveLayoutSpecPreset,
  resolveTypographySpecPreset,
  clearSpecPresetCache,
} from "./specPresetResolver";

describe("resolveSpecPreset", () => {
  beforeEach(() => clearSpecPresetCache());

  it("returns numeric width/height for Kbd size=md", () => {
    const preset = resolveSpecPreset("Kbd", "M");
    expect(typeof preset.width === "number" || preset.width === undefined).toBe(
      true,
    );
    expect(
      typeof preset.height === "number" || preset.height === undefined,
    ).toBe(true);
    // Kbd 스펙은 height에 고정값이 있음 (size md 기준 26)
    expect(preset.height).toBeGreaterThan(0);
  });

  it("returns {} for unknown tag", () => {
    expect(resolveSpecPreset("UnknownTag", "M")).toEqual({});
  });

  it("returns {} for null element type", () => {
    expect(resolveSpecPreset(undefined, undefined)).toEqual({});
  });

  it("caches by (type, size) — same input returns same reference", () => {
    const a = resolveSpecPreset("Kbd", "M");
    const b = resolveSpecPreset("Kbd", "M");
    expect(a).toBe(b);
  });

  it("different size returns different cached entry", () => {
    const md = resolveSpecPreset("Kbd", "M");
    const lg = resolveSpecPreset("Kbd", "L");
    expect(md).not.toBe(lg);
  });

  // L2 (리뷰 지적): flat-spec fallback — sizes 객체 없는 spec 안전 처리
  it("returns {} gracefully when spec has no sizes object (flat-spec fallback)", () => {
    // 일부 spec(ToggleButton/TagGroup 등)은 flat 구조일 수 있음
    // resolveSpecPreset은 sizes[size] 미존재 시 빈 객체 반환해야 한다
    const preset = resolveSpecPreset("ToggleButton", "M");
    // 존재하지 않거나 sizes 미보유 시에도 throw 없이 객체 반환
    expect(preset).toEqual(expect.any(Object));
  });

  it("returns {} when sizes exists but target size key is absent", () => {
    // 예: size="xxl"처럼 해당 컴포넌트에 정의 안 된 size 요청
    const preset = resolveSpecPreset("Kbd", "xxl");
    expect(preset).toEqual({});
  });

  // ADR-912 R1 후속 (2026-06-12): Select family 의 sizes[size].height(md=30)는
  //   SelectTrigger(입력 trigger 행) 높이이지 컨테이너(Label + gap + Trigger = 54) 전체
  //   높이가 아니다. Style Panel Transform Height 에서 30 오표시 → height 축 preset 제외
  //   (auto 표시). progress/slider archetype 과 동일 처리 (TRACK_HEIGHT_TYPES type 기반).
  //   전수 보강 (2026-06-23): catalog height 가 박혀 있으나 CSS generator 가 컨테이너 height 를
  //   skip(=auto) 하는 컴포넌트 9개 추가 (DateField/TimeField/Tabs/TabList/TextField/TextArea/
  //   ColorField/Pagination/FileTrigger). DateField/TimeField/Tabs/TabList 는 layout 이 catalog
  //   height 를 입력/tab bar 행 높이로 live 소비(catalog 보존), 나머지 5개는 dead 값 → 패널만 제외.
  it.each([
    "Select",
    "ComboBox",
    "NumberField",
    "SearchField",
    "DateField",
    "TimeField",
    "Tabs",
    "TabList",
    "TextField",
    "TextArea",
    "ColorField",
    "FileTrigger",
  ])(
    "%s 는 height 축을 preset 에서 제외 (컨테이너 height=auto, 입력/track 행 고정값 오표시 방지)",
    (type) => {
      const preset = resolveSpecPreset(type, "M");
      expect(
        preset.height,
        `${type}.height 가 preset 에 노출되면 패널이 입력/track 행 높이를 컨테이너 높이로 오표시`,
      ).toBeUndefined();
      expect(preset.minHeight).toBeUndefined();
      expect(preset.maxHeight).toBeUndefined();
      // width 축은 정상 노출 (회귀 0) — 예: TextField.width="fit-content" 보존
      expect("height" in preset).toBe(false);
    },
  );

  // (2026-11-14, 사용자 「Pagination width · height fit-content」) Pagination 의 높이는 rule
  //   `containerStyles` 의 `fit-content` (버튼 줄 높이) — 패널은 그 값을 보이고, 크기 표의 고정 행
  //   높이 (`sizes[size].height`) 는 여전히 내지 않는다.
  it("Pagination 의 height preset 은 rule 의 fit-content (크기 표 고정값 아님)", () => {
    const preset = resolveSpecPreset("Pagination", "M");
    expect(preset.height).toBe("fit-content");
    expect(preset.width).toBe("fit-content");
    expect(preset.minHeight).toBeUndefined();
    expect(preset.maxHeight).toBeUndefined();
  });

  // Label 은 sizes.height 가 0 이라 행 높이가 새지 않고, height 는 catalog containerStyles 의
  //   `fit-content` 선언 그대로 (사용자 결정 2026-09-29 — 손 CSS 에만 있던 값을 catalog 로).
  it("Label height preset = containerStyles 선언 fit-content", () => {
    const preset = resolveSpecPreset("Label", "M");
    expect(preset.height).toBe("fit-content");
    expect(preset.minHeight).toBeUndefined();
    expect(preset.maxHeight).toBeUndefined();
  });

  it("progress/slider archetype 의 height 축 제외는 유지 (회귀 0)", () => {
    // 기존 TRACK_HEIGHT_ARCHETYPES 동작 보존 — type 기반 set 추가가 archetype 경로를 깨지 않음
    const progress = resolveSpecPreset("ProgressBar", "M");
    expect(progress.height).toBeUndefined();
  });
});

describe("resolveLayoutSpecPreset", () => {
  beforeEach(() => clearSpecPresetCache());

  it("returns {} for undefined type", () => {
    expect(resolveLayoutSpecPreset(undefined, undefined)).toEqual({});
  });

  it("returns {} for unknown tag", () => {
    expect(resolveLayoutSpecPreset("UnknownTag", "M")).toEqual({});
  });

  it("returns {} for absent size key", () => {
    // ADR-083 Phase 11 이후: Kbd 가 containerStyles 보유. containerStyles 미보유 spec
    // 대체 샘플로 Modal(layout containerStyles 없음) 사용.
    expect(resolveLayoutSpecPreset("Modal", "xxl")).toEqual({});
  });

  it("caches by (type, size) — same input returns same reference", () => {
    const a = resolveLayoutSpecPreset("Dialog", "M");
    const b = resolveLayoutSpecPreset("Dialog", "M");
    expect(a).toBe(b);
  });

  it("only includes keys whose numeric values are defined in spec", () => {
    // gap/padding*/margin* 중 spec에 정의된 것만 number로 포함 — 미정의는 undefined
    // ADR-083 Phase 11: Kbd 이 containerStyles 보유로 display(string) 포함됨.
    // 본 테스트는 sizes-only numeric 추출 검증이므로 Modal 사용.
    const preset = resolveLayoutSpecPreset("Modal", "M");
    for (const k of Object.keys(preset) as (keyof typeof preset)[]) {
      expect(typeof preset[k]).toBe("number");
    }
  });

  it("returns object gracefully for flat-spec components", () => {
    const preset = resolveLayoutSpecPreset("ToggleButton", "M");
    expect(preset).toEqual(expect.any(Object));
  });
});

describe("ADR-082 G2 — 3-tier fallback chain (containerStyles → composition → sizes)", () => {
  beforeEach(() => clearSpecPresetCache());

  describe("Non-composite containerStyles (ADR-071 스키마)", () => {
    it("ListBox.containerStyles → Appearance preset (borderRadius/borderWidth/colors)", () => {
      // ListBox rule (2026-10-13 — the RAC reference): { borderRadius: "{radius.xl}"=16 (ADR-295),
      //   borderWidth: "{border.width.hairline}"=0.5, background: "{color.container}" (ADR-303),
      //   border: "{color.border}" }
      const preset = resolveAppearanceSpecPreset("ListBox", undefined);
      expect(preset.borderRadius).toBe(16);
      expect(preset.borderWidth).toBe(0.5);
      expect(preset.backgroundColor).toBe(
        "var(--container-bg, var(--page-background, var(--bg)))",
      );
      expect(preset.borderColor).toBe("var(--border)");
    });

    it("ListBox.containerStyles → Layout preset (gap/padding 4-way split)", () => {
      // ListBox rule (2026-10-13): no gap; padding 4 a side — no item margins (사용자
      //   「margin은 없애고 react-aria-ListBox 에 padding으로」).
      const preset = resolveLayoutSpecPreset("ListBox", undefined);
      expect(preset.gap ?? 0).toBe(0);
      expect(preset.paddingTop).toBe(4);
      expect(preset.paddingRight).toBe(4);
      expect(preset.paddingBottom).toBe(4);
      expect(preset.paddingLeft).toBe(4);
    });

    // paddingX/paddingY 축 → 4-way normalization (20+ spec 이 sizes 경로에서 이 형식 사용).
    // normalization 없으면 Panel Layout 이 0 으로 표시됨.
    it("Button.sizes.M (paddingX/Y) → 4-way padding 축 정규화", () => {
      // Button.sizes.M = { paddingX: 16, paddingY: 7 } (ADR-295 Phase 3 — the S2 centring padding; Phase
      //   3c-3 — S2 `pill`, the height / 2; `20388ea2e` — S2 fill border 0, (32 − 18) / 2 = 7)
      const preset = resolveLayoutSpecPreset("Button", "M");
      expect(preset.paddingLeft).toBe(16);
      expect(preset.paddingRight).toBe(16);
      expect(preset.paddingTop).toBe(7);
      expect(preset.paddingBottom).toBe(7);
    });

    it("Badge.sizes.M (paddingX/Y) → 4-way padding 축 정규화", () => {
      // BadgeSpec.sizes.M 가 paddingX/Y 사용
      const preset = resolveLayoutSpecPreset("Badge", "M");
      expect(preset.paddingLeft).toBeGreaterThan(0);
      expect(preset.paddingRight).toBe(preset.paddingLeft);
      expect(preset.paddingTop).toBeGreaterThanOrEqual(0);
      expect(preset.paddingBottom).toBe(preset.paddingTop);
    });

    // ── overlay elevation 정본 (2026-07-25) ────────────────────────────
    //   그림자 정본이 수동 CSS 에만 있던 동안 catalog tier 가 비어 Style Panel 의
    //   Box Shadow 가 항상 "none" 이었다. catalog 로 이관했으므로 preset 이 실제
    //   CSS 값을 그대로 돌려줘야 한다 (generated CSS 와 같은 source).
    //
    //   ADR-166 Phase 2: catalog 값이 `{shadow.md}` TokenRef 로 바뀌었다.
    //   2026-11-10: preset 은 그 토큰의 **CSS 변수** 를 돌려준다 — 노드에 저장된 토큰 preset
    //   (`var(--shadow-md)`) 과 같은 글자라 Effect 절이 둘 다 토큰 한 행으로 보인다. light 리터럴로
    //   풀면 rule 의 그림자만 3층 리터럴 행으로 보였다 (사용자 보고 — Library Popover 3행 vs Button 1행).
    it("Popover.containerStyles → Appearance preset boxShadow (토큰의 CSS 변수)", () => {
      const preset = resolveAppearanceSpecPreset("Popover", "M");
      expect(preset.boxShadow).toBe("var(--shadow-md)");
    });

    // ADR-303 (2026-11-08): S2 1.8.2 배정 — Tooltip · Modal 은 그림자가 없고 Popover 만 `elevated`.
    //   ADR-166 의 「Tooltip < Popover < Modal 서열」 을 대체했다 (토큰 값은 그대로).
    it("overlay 3건의 Appearance preset boxShadow = S2 배정 (Popover 만)", () => {
      const seq = (["Tooltip", "Popover", "Modal"] as const).map(
        (t) => resolveAppearanceSpecPreset(t, "md").boxShadow,
      );
      expect(seq).toEqual([undefined, "var(--shadow-md)", undefined]);
    });

    // Popover 는 containerStyles 가 boxShadow만 보유하므로 variant 색상 emit이 살아 있다.
    // Style Panel도 generated CSS의 default variant 색상을 같은 catalog source에서 읽는다.
    it("Popover.containerStyles의 비색상 필드가 default variant 색상 해석을 막지 않는다", () => {
      const preset = resolveAppearanceSpecPreset("Popover", "M");
      const paint = resolveStylePanelCatalogPaint("Popover", "M", undefined, {
        ...preset,
      });
      expect(paint?.backgroundColor).toBe("{color.layer-2}");
      // (`71922bd0f` S2 Popover 표면: 테두리 없음 — elevated 그림자 · 모드 전용 outline 이 경계)
      expect(paint?.borderColor).toBe("{color.transparent}");
    });

    it("Menu.containerStyles → Appearance preset", () => {
      // MenuSpec.containerStyles = { borderRadius: "{radius.md}"=8 (ADR-295), borderWidth: 1,
      //   background: "{color.container}" (ADR-303), border: "{color.border}" }
      const preset = resolveAppearanceSpecPreset("Menu", undefined);
      expect(preset.borderRadius).toBe(8);
      expect(preset.borderWidth).toBe(1);
      expect(preset.backgroundColor).toBe(
        "var(--container-bg, var(--page-background, var(--bg)))",
      );
    });
  });

  describe("Composite composition.* (ADR-036 Phase 3a 스키마) — sizes 우선, composition 은 sizes 없을 때만 반영", () => {
    it("Select.sizes.M.gap=7 이 composition.gap=4 를 override (회귀 0 보장)", () => {
      // SelectSpec.sizes.M.gap = 6 우선 반영, composition.gap="var(--spacing-xs)"=4 는 fallback 만
      const preset = resolveLayoutSpecPreset("Select", "M");
      // ADR-295 Phase 3c-3b ③: S2 `--field-gap` (32 − 18) / 2.
      expect(preset.gap).toBe(7);
    });

    it("Select size=absent → sizes 없음 → composition.gap=4 반영", () => {
      // 존재하지 않는 size 키 → sizes preset 빈 객체 → composition fallback 발동
      const preset = resolveLayoutSpecPreset("Select", "xxl");
      expect(preset.gap).toBe(4);
    });

    it("ComboBox size=absent → composition.gap fallback 확인", () => {
      const preset = resolveLayoutSpecPreset("ComboBox", "xxl");
      expect(preset.gap).toBe(4);
    });
  });

  describe("fallback 우선순위 — sizes 가 최우선 (회귀 0)", () => {
    it("sizes 값이 있으면 containerStyles/composition 덮어씀", () => {
      // Button 은 sizes.M 에 숫자 필드 있음 + composition 없음 → sizes 반환 유지
      const preset = resolveAppearanceSpecPreset("Button", "M");
      // Button.sizes.M.borderRadius 가 있으면 그 값 우선
      if (typeof preset.borderRadius === "number") {
        expect(preset.borderRadius).toBeGreaterThanOrEqual(0);
      }
    });

    it("containerStyles 만 있고 sizes 없으면 containerStyles 반환", () => {
      // ListBox 는 sizes 블록 자체가 거의 비어있고 containerStyles 보유
      const preset = resolveAppearanceSpecPreset("ListBox", undefined);
      expect(preset.borderRadius).toBe(16); // from containerStyles
    });
  });

  describe("캐싱 — 3-tier merge 결과도 캐시 재사용", () => {
    it("동일 (type, size) 재호출 시 identical reference", () => {
      const a = resolveAppearanceSpecPreset("ListBox", undefined);
      const b = resolveAppearanceSpecPreset("ListBox", undefined);
      expect(a).toBe(b);
    });
  });

  describe("ADR-082 P3 — Flex/Grid 레이아웃 키 (display/flexDirection/alignItems/justifyContent)", () => {
    it("Non-composite containerStyles: ListBox → display=flex / flexDirection=column (camelCase 경로)", () => {
      // ListBoxSpec.containerStyles = { display: "flex", flexDirection: "column", ... }
      const preset = resolveLayoutSpecPreset("ListBox", undefined);
      expect(preset.display).toBe("flex");
      expect(preset.flexDirection).toBe("column");
    });

    // ADR-171 Phase 1 (2026-07-29): Pagination 의 실효 layout 은 수동 `Table.css` 에만
    //   있었다 (`display:flex · justify-content:space-between · gap:var(--spacing-sm)`).
    //   catalog 가 그 값을 몰라 Style Panel 이 layout preset 을 "없음" 으로 표시했는데,
    //   Phase 1 이 실효값을 catalog 로 이관해 이제 panel 이 실제 값을 읽는다.
    //   아래 기대값 전환은 그 개선이다 — `undefined` 는 "spec 이 삭제됐다" 는 사실을
    //   반영했을 뿐 사용자에게 보이는 값과는 무관했다.
    it("Pagination — 실효 DOM 값이 catalog 로 이관되어 layout preset 이 공급된다 (ADR-171 Phase 1)", () => {
      // Pagination 은 catalog cutover 로 spec 삭제(2026-06-15) → TAG_SPEC_MAP["Pagination"]=undefined →
      //   resolver 가 composition.containerStyles 를 공급하지 않음. 구 spec 의
      //   composition.containerStyles.flex-direction:column 은 factory props.style.flexDirection:row 가
      //   @layer 위로 덮던 dead 값이었으므로(ADR-907 Layer B), 제거가 정본. Style Panel 의 Pagination
      //   layout 표시는 factory props.style SSOT 기반.
      // 참고: Pagination 은 base composition.containerStyles 에 layout 키(display/flex-direction)를
      //   분기 없이 직접 공급하던 유일한 등록 spec 이었음(나머지 composite 는 containerVariants 분기).
      //   cutover 로 해당 E2E 샘플 소실 — layoutFromContainerStyles/layoutFromComposition extractor 의
      //   kebab→camel 정규화 자체는 resolver 내부 로직(specPresetResolver.ts:381/405)으로 보존되며,
      //   다른 layout 키 공급 spec 이 생기면 E2E 으로 재검증(line 250-252 동일 철학).
      const preset = resolveLayoutSpecPreset("Pagination", undefined);
      expect(preset.display).toBe("flex");
      // (2026-11-14: S2 action group 값 — 상자가 버튼 줄만큼이라 space-between 이 없다.)
      expect(preset.justifyContent).toBeUndefined();
      // flexDirection 은 catalog 에 없다 — 실효 DOM 도 row(초기값)라 선언이 불필요하다.
      expect(preset.flexDirection).toBeUndefined();
    });

    it("containerStyles 미보유 Spec → 레이아웃 키 undefined (기존 기본값 경로 유지)", () => {
      // ADR-083 Phase 11 이후: Kbd 가 containerStyles 보유. 미보유 대표 샘플로
      // Modal(layout containerStyles 없음) 사용.
      const preset = resolveLayoutSpecPreset("Modal", "M");
      expect(preset.display).toBeUndefined();
      expect(preset.flexDirection).toBeUndefined();
      expect(preset.alignItems).toBeUndefined();
      expect(preset.justifyContent).toBeUndefined();
    });

    // ADR-082 P3 resolver 인프라 검증 — 실제 등록 Spec 중 루트 containerStyles 에
    //   alignItems/justifyContent 를 공급하는 케이스는 현재 없음 (ListBoxItem 은 TAG_SPEC_MAP
    //   미등록, ADR-076 synthetic item 전환 중). extractor 동작은 아래 단위 호출로 검증.
    it("layoutFromContainerStyles 는 alignItems/justifyContent CSS 값을 그대로 통과시킨다", () => {
      // resolveLayoutSpecPreset 내부 extractor 검증용 — 실제 spec 공급이 생기면 E2E 으로 승격
      // 이 케이스는 resolver 자체 단위 경로만 커버
      const preset = resolveLayoutSpecPreset("ListBox", undefined);
      expect(preset.alignItems).toBeUndefined(); // ListBox 는 정의 없음
      expect(preset.justifyContent).toBeUndefined();
    });
  });

  describe("ADR-082 P3 fix — sizes 경로 TokenRef 해석 (pickNumeric → resolveToNumber)", () => {
    it("Badge.sizes.XS.borderRadius = '{radius.sm}' → 4 로 resolve · M 은 control 모서리 8", () => {
      // TokenRef 인 size 값이 기존 typeof number 필터로 skip 되던 버그의 회귀 검사. ADR-295 Phase 3c-3b 뒤
      //   Badge 는 S2 control 모서리 (S · M · L · XL = 7 · 8 · 9 · 10 px 숫자, XS 만 `{radius.sm}`) 다.
      //   ADR-912 후속 Phase 4: bold/subtle/outline 전환 시 DOM box footprint 고정용 transparent border 1px.
      expect(resolveAppearanceSpecPreset("Badge", "XS").borderRadius).toBe(4);
      const preset = resolveAppearanceSpecPreset("Badge", "M");
      expect(preset.borderRadius).toBe(8);
      expect(preset.borderWidth).toBe(1);
    });

    it("InlineAlert.sizes.M.borderRadius = 10 (px 숫자, 2026-10-30) → 10 으로 resolve", () => {
      // InlineAlert 는 borderWidth 필드 자체 없음 → undefined 유지 (sizes 미정의 = 기본값 0)
      const preset = resolveAppearanceSpecPreset("InlineAlert", "M");
      expect(preset.borderRadius).toBe(10);
      expect(preset.borderWidth).toBeUndefined();
    });

    it("Button.sizes.M.borderRadius = '{radius.full}' → 9999 로 resolve (S2 pill, 2026-10-28)", () => {
      // 가장 사용 빈도 높은 spec — 기존 숫자 필터에서 skip 되던 회귀 복구
      const preset = resolveAppearanceSpecPreset("Button", "M");
      expect(preset.borderRadius).toBe(9999);
    });

    it("숫자 그대로 저장된 sizes 필드는 회귀 없이 통과 (Kbd.sizes.M.height)", () => {
      // Kbd.sizes.M.height = 26 (숫자) — resolveToNumber 가 숫자 통과
      const preset = resolveSpecPreset("Kbd", "M");
      expect(preset.height).toBe(26);
    });
  });

  // ADR-082 P5 Gate G4 matrix — 10 Spec × 4 section 반환값 entry-point snapshot.
  //   Chrome MCP 인프라가 구성되기 전 자동화 snapshot 으로 간접 입증. 각 assertion 은
  //   design breakdown §P5 Gate G4 sample 대상과 1:1 대응. 신규 Spec (DatePicker /
  //   ListBoxItem / ToggleButtonGroup / CheckboxGroup) 4 종을 명시적으로 커버하고,
  //   기존 covered Spec 은 고수준 smoke assertion 으로 통합.
  describe("ADR-082 P5 Gate G4 — 10 Spec × 4 section entry-point snapshot", () => {
    beforeEach(() => clearSpecPresetCache());

    it("ListBox (Non-composite containerStyles) — 4 section 집약", () => {
      // 2026-07-29: `maxHeight:"300px"` 고정값 제거 — 컨테이너 높이는 내용이 정한다.
      expect(resolveSpecPreset("ListBox", undefined)).toMatchObject({
        width: "100%",
      });
      expect(resolveAppearanceSpecPreset("ListBox", undefined)).toMatchObject({
        borderRadius: 16,
        borderWidth: 0.5,
        backgroundColor:
          "var(--container-bg, var(--page-background, var(--bg)))",
        borderColor: "var(--border)",
      });
      expect(resolveLayoutSpecPreset("ListBox", undefined)).toMatchObject({
        display: "flex",
        flexDirection: "column",
      });
      // Typography: ListBoxSpec.sizes.M.fontSize='{typography.text-sm}'=14
      expect(resolveTypographySpecPreset("ListBox", "M")).toMatchObject({
        fontSize: 14,
      });
    });

    it("Menu (Non-composite containerStyles) — Appearance / Layout", () => {
      expect(resolveAppearanceSpecPreset("Menu", undefined)).toMatchObject({
        borderRadius: 8,
        borderWidth: 1,
        backgroundColor:
          "var(--container-bg, var(--page-background, var(--bg)))",
      });
      // ADR-256 후속 4: Menu 노드 = 목록 (top level = structure 와 같은 flex column) — trigger 는
      // MenuTrigger 의 Button 노드. 종전 (ADR-151 B7) 은 trigger 상자 inline-flex 였다.
      expect(resolveLayoutSpecPreset("Menu", undefined)).toMatchObject({
        display: "flex",
        flexDirection: "column",
      });
    });

    it("ListBoxItem (childSpecs 자동 등록 + 4 필드 alignment) — P4 연관 검증", () => {
      // ListBoxItemSpec.containerStyles = { display, flexDirection, alignItems, justifyContent }
      expect(resolveLayoutSpecPreset("ListBoxItem", undefined)).toMatchObject({
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
      });
    });

    it("Select (Composite composition.gap) — sizes.M.gap=7 우선, undefined size 시 composition fallback", () => {
      expect(resolveLayoutSpecPreset("Select", "M").gap).toBe(7);
      expect(resolveLayoutSpecPreset("Select", "xxl").gap).toBe(4);
    });

    it("ComboBox (Composite composition.gap) — sizes.M.gap=7 우선", () => {
      // ComboBox 도 Select 와 동일 sizes.*.gap 구조 + composition.gap="var(--spacing-xs)"
      expect(resolveLayoutSpecPreset("ComboBox", "M").gap).toBe(7);
      expect(resolveLayoutSpecPreset("ComboBox", "xxl").gap).toBe(4);
    });

    it("DatePicker (containerStyles.display + composition.gap) — Layout 2 필드 공급", () => {
      const preset = resolveLayoutSpecPreset("DatePicker", "xxl");
      // containerStyles.display="flex" 는 sizes 와 무관하게 항상 반영
      expect(preset.display).toBe("flex");
      // size=xxl 미정의 → composition.gap fallback (4)
      expect(preset.gap).toBe(4);
    });

    it("TextField (containerStyles.display + composition 커스텀 CSS var) — scope 외 필드는 미반영", () => {
      // TextFieldSpec.containerStyles.display="flex" — Layout 에 반영
      const layout = resolveLayoutSpecPreset("TextField", "xxl");
      expect(layout.display).toBe("flex");
      // composition.containerStyles = { width:"100%" } → Transform 경로 kebab 허용
      //   (2026-06-24: field 패밀리 width 정본 정정 — 기존 stale "fit-content" → "100%").
      const transform = resolveSpecPreset("TextField", "xxl");
      expect(transform.width).toBe("100%");
      // composition.containerStyles 의 '--label-font-size' 등 커스텀 CSS var 은
      //   resolver scope 외 → Typography preset 에 미반영 (현재 scope 외 명시)
      const typo = resolveTypographySpecPreset("TextField", "xxl");
      expect(typo.fontSize).toBeUndefined();
    });

    it("CheckboxGroup (containerStyles.display + composition.gap) — custom '--cb-items-gap' 은 scope 외", () => {
      // CheckboxGroupSpec.containerStyles.display="flex" + composition.gap="var(--spacing-xs)"=4
      const preset = resolveLayoutSpecPreset("CheckboxGroup", "xxl");
      expect(preset.display).toBe("flex");
      expect(preset.gap).toBe(4);
      // composition.containerStyles 의 '--cb-items-gap: 12px' 은 커스텀 CSS var →
      //   resolver 가 인지하지 않음 (현재 scope 외). 향후 확장 후보.
    });

    it("ToggleButtonGroup (containerStyles.display/alignItems + composition.containerStyles.width) — 2 경로 병합", () => {
      // 최상위 containerStyles.display="flex", alignItems="center"
      const layout = resolveLayoutSpecPreset("ToggleButtonGroup", undefined);
      expect(layout.display).toBe("flex");
      expect(layout.alignItems).toBe("center");
      // composition.containerStyles.width="fit-content" → Transform width 반영
      const transform = resolveSpecPreset("ToggleButtonGroup", undefined);
      expect(transform.width).toBe("fit-content");
    });

    it("Button (sizes 전용 — 기존 회귀 경로 보존)", () => {
      // sizes.M.borderRadius='{radius.full}'=9999 (S2 pill, 2026-10-28) → Appearance.borderRadius
      expect(resolveAppearanceSpecPreset("Button", "M").borderRadius).toBe(
        9999,
      );
      const layout = resolveLayoutSpecPreset("Button", "M");
      // catalog Button.containerStyles.display 는 DOM 과 같은 `inline-flex` (ADR-923 Phase 5,
      // 2026-09-02). 2026-06-27 에 `flex` 로 바꿨던 이유 (Direction selector 가 inline-flex 를
      // block 으로 오표시) 는 Phase 4 가 패널 판정을 inner 기준 (flex | inline-flex) 으로 고쳐
      // 사라졌다 — useLayoutAuxiliary isFlexDisplay.
      expect(layout.display).toBe("inline-flex");
      expect(layout.alignItems).toBe("center");
    });

    it("Table 자식 layout 은 catalog rule 에서 공급 (ADR-277 — 표는 Table 하나)", () => {
      expect(resolveSpecPreset("Table", undefined)).toMatchObject({
        width: "100%",
      });
      expect(resolveLayoutSpecPreset("TableHeader", undefined)).toMatchObject({
        display: "flex",
        flexDirection: "row",
      });
      expect(resolveLayoutSpecPreset("TableBody", undefined)).toMatchObject({
        display: "flex",
        flexDirection: "column",
      });
      expect(resolveLayoutSpecPreset("Row", undefined)).toMatchObject({
        display: "flex",
        flexDirection: "row",
      });
      // (ADR-295 후속 B2: the S2 header 32 — density-free — over the cell line 18 and its 1px line.)
      expect(resolveLayoutSpecPreset("Column", undefined)).toMatchObject({
        paddingTop: 6.5,
        paddingRight: 16, // (S2 table-edge-to-content — ADR-295 후속 C7)
        paddingBottom: 6.5,
        paddingLeft: 16,
      });
      expect(resolveTypographySpecPreset("Column", undefined)).toMatchObject({
        fontWeight: "600",
      });
      // (ADR-295 후속: regular 11 — the S2 row 40 over the cell line 18.)
      expect(resolveLayoutSpecPreset("Cell", undefined)).toMatchObject({
        paddingTop: 11,
        paddingRight: 16, // (S2 table-edge-to-content — ADR-295 후속 C7)
        paddingBottom: 11,
        paddingLeft: 16,
      });
    });
  });

  describe("ADR-082 A2 — Transform extractor (containerStyles / composition string 값)", () => {
    it("containerStyles 의 string 값 → preset 통과 (width / maxHeight)", () => {
      // 이 테스트가 지키는 것은 "containerStyles 의 string 값이 transform extractor 를
      //   통과한다" 이지 특정 컴포넌트가 300 이라는 사실이 아니다. maxHeight 검체는 고정값
      //   제거를 따라 두 번 이사했다 — ListBox(2026-07-29 제거) → Tree(2026-08-20 제거,
      //   같은 근거) → Menu. 검체가 또 사라지면 그때 남아 있는 string 치수 보유 컴포넌트로
      //   옮기면 된다(`grep 'maxHeight' componentRulesTable.ts`).
      expect(resolveSpecPreset("ListBox", undefined).width).toBe("100%");
      expect(resolveSpecPreset("ListBox", undefined).maxHeight).toBeUndefined();
      expect(resolveSpecPreset("Tree", undefined).maxHeight).toBeUndefined();
      expect(resolveSpecPreset("Menu", undefined).maxHeight).toBe("300px");
    });

    it("Toolbar.composition.containerStyles.width='fit-content' → string 통과 (kebab 경로)", () => {
      const preset = resolveSpecPreset("Toolbar", undefined);
      expect(preset.width).toBe("fit-content");
    });

    it("containerStyles 미보유 Spec → string 필드 undefined (기존 기본값 경로 유지)", () => {
      // ADR-083 Phase 11 이후: Kbd 가 containerStyles 보유. 미보유 대표 샘플로
      // Modal(layout containerStyles 없음) 사용.
      const preset = resolveSpecPreset("Modal", "M");
      expect(
        typeof preset.height === "number" || preset.height === undefined,
      ).toBe(true);
      // width 는 Modal.sizes.M 에 미정의 → undefined
      expect(preset.width).toBeUndefined();
    });
  });

  // ADR-912 Phase 4 — Style Panel preset source = catalog (TAG_SPEC_MAP 직독 제거).
  //   variant override 경로(resolveLayoutSpecPreset 의 props 분기)를 명시 검증. 위 27 test 는
  //   props 미전달이라 base 경로만 커버 — variant 경로는 본 describe 가 전담.
  describe("ADR-912 Phase 4 — variant override 경로 (catalog containerVariants)", () => {
    beforeEach(() => clearSpecPresetCache());

    // breakdown §2-5 TextField 기대값표: top → column(override 없음) / side → row + flex-start.
    it("TextField labelPosition=top → base column 유지 (variant override 없음)", () => {
      const top = resolveLayoutSpecPreset("TextField", "M", {
        labelPosition: "top",
      });
      expect(top.display).toBe("flex");
      expect(top.flexDirection).toBe("column");
    });

    // (2026-10-10: a side field is S2 `field()`'s grid — `auto 1fr` — not a flex row.)
    it("TextField labelPosition=side → display=grid + alignItems=start (top-level containerVariants)", () => {
      const side = resolveLayoutSpecPreset("TextField", "M", {
        labelPosition: "side",
      });
      expect(side.display).toBe("grid");
      expect(side.alignItems).toBe("start");
    });

    it("TagGroup labelPosition=side → display=grid, 다른 필드와 같은 라벨 열 (top-level containerVariants)", () => {
      const side = resolveLayoutSpecPreset("TagGroup", "M", {
        labelPosition: "side",
      });
      expect(side.display).toBe("grid");
      expect(side.alignItems).toBe("start");
    });

    // nested(structure.composition.containerVariants) fallback 복원 검증 — Select/Form/Toolbar 류는
    //   variant 를 nested 에만 보유. resolveCatalogContainerVariants 의 top-level ?? nested fallback 으로
    //   Style Panel(+implicitStyles)에 반영. spec 삭제 cutover 로 누락됐던 것을 Phase 4 에서 복원.
    it("Select labelPosition=side → display=grid (nested containerVariants fallback)", () => {
      const side = resolveLayoutSpecPreset("Select", "M", {
        labelPosition: "side",
      });
      expect(side.display).toBe("grid");
      expect(side.alignItems).toBe("start");
    });

    it("Toolbar orientation=vertical → flexDirection=column (nested containerVariants fallback)", () => {
      const vertical = resolveLayoutSpecPreset("Toolbar", "M", {
        orientation: "vertical",
      });
      expect(vertical.flexDirection).toBe("column");
    });

    it("props 미전달 시 variant override 없음 (base 경로만)", () => {
      const base = resolveLayoutSpecPreset("TextField", "M");
      // labelPosition props 없음 → base column 유지
      expect(base.flexDirection).toBe("column");
    });
  });
});

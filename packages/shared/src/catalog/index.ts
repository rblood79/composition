/**
 * ADR-142 — catalog 공개 surface.
 * `PrimitiveBinding` / `PropContract` / `ComponentCatalogEntry` 타입 +
 * `componentCatalog` 등록 SSOT + `toRacProps` 투영기.
 */
export * from "./types";
export * from "./cutover";
export * from "./nesting/nestingRules";
export * from "./componentCatalog";
export { CHART_CREATION_VARIANTS } from "./chartCreation";
export * from "./outputs/toRacProps";
export * from "./outputs/domIdentity";
export * from "./outputs/inspectorFields";
// ADR-912 1A-(b) — DOM 시각 override 어댑터 (override 전용)
// ADR-912 1A-(c) — Skia 시각 어댑터 (base⊕override ⊕ token 해소, 같은 resolveMergedStyle 코어)
export * from "./bindings";
// ADR-148 Phase 0 — slotRole 공용 vocabulary + slot 구성 resolver (설계도 §2-1)
export * from "./slotRoles";
export * from "./indicatorFill";
// ADR-148 Phase 2 — reusable 템플릿 바인딩 `{키}` 치환 엔진 (propsSchema gate)
export * from "./templateBinding";
// ADR-142 G2(b) B — 컴포넌트 시각 규칙 resolver (build-time 생성 테이블 소비, spec 참조 0)
export * from "./resolvers/resolveComponentRule";
export {
  activeDesignSystem,
  activeDesignSystemKey,
  derivedFromActiveSet,
} from "./designSystem/active";
// ADR-912 후속 Phase 1 — root symbolic paint state/precedence 단일 진입점
export * from "./resolvers/resolveCatalogPaint";
export {
  evaluateConditionTree,
  type ConditionSet,
  type ConditionalValue,
} from "./rule/conditionTree";
export {
  cssCornerGradientLine,
  evaluatePaint,
  evaluatePaintImage,
  paintGradientCss,
  parsePaintGradientCss,
  paintAt,
  type ComponentRulePaint,
  type PaintLinearGradient,
  type PaintTree,
  type PaintValue,
} from "./rule/rulePaintTree";
// 그릴 catalog 변형 이름 — Canvas rule 실행기와 DOM 쪽 rule paint 판정이 같이 읽는다 (ADR-248 G5)
export * from "./resolvers/resolveCatalogVariantName";
// ADR-227 — 테마 snapshot 의 DOM 의미 변수 이름을 같은 표에서 읽는다
export { colorTokenToCss } from "./resolvers/colorTokenToCss";
// 트리거 아이콘 glyph 크기 — DOM wrapper 와 Skia icon_font 가 공유하는 단일 SSOT
// ADR-923 Phase 5 후속 — parent delegation 의 자식 font-size (FieldError hint) — layout·Skia·CSS 공통 원천
export * from "./resolvers/resolveDelegatedChildFontSize";
// ADR-912 catalog SSOT collapse — 컨테이너 base/variant/structure/size-value 단일 진입 (specs import 0)
export * from "./resolvers/resolveCatalogContainer";
export * from "./resolvers/resolveCatalogRuleCanvasBox";
// ADR-912 1A-(b) — base/override 2층 분리 코어 (HC#3)
// ADR-912 1A-(4) — 편집 계약 단일 진입점 (semantic ∪ universal style, origin 태그, HC#1/#2)

export * from "./outputs/editFields";

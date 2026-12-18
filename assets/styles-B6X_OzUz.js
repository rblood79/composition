var e=`/* ============================================
   composition Component Styles — preview / publish 번들 (단일 채널)
   ============================================

   preview (apps/builder/src/preview/index.tsx) 와 publish (apps/publish/src/styles/index.css)
   가 싣는다. 파리티 테스트는 \`?inline\` 으로 같은 파일을 DOM leg 에 넣는다.
   builder 는 이 파일을 싣지 않는다 — 빌더 위젯은 apps/builder/src/builder/styles/widgets/ (ADR-305).

   로드 모델 (2026-09-16 정리):
   - 컴포넌트 .tsx 는 CSS 를 import 하지 않는다. 앱마다 번들 하나가 순서를 명시한다.
     그전엔 .tsx 의 JS import 와 이 파일의 @import 가 같은 문서에 컴포넌트 CSS 61장을
     두 번 실었고 (Vite dev <style> 두 장 · production CSS 사본 · DevTools 취소선 짝),
     preview 와 builder 의 캐스케이드 순서가 서로 달랐다 (JS 평가 순서 vs @import 순서).
   - 이 파일의 순서는 그날 preview 문서의 **실효 순서** 그대로다 — JS 로만 실리던 파일
     (아래 첫 블록) 이 앞, 그 뒤가 종전 index.css 순서. 같은 특이도의 규칙은 뒤가 이기므로
     블록을 옮기면 시각이 바뀐다. 순서 변경은 preview 전 컴포넌트 computed style 대조로만.
   - 공용 기반 (base · animations · utilities · forms · overlays · orphan 수동 CSS) 도 여기
     종전 자리에 있다 — foundation.css 는 builder 번들 전용이다.

   ADR-036: Spec-First Single Source
   - generated/ CSS: catalog 에서 자동 생성 (pnpm build:specs) — Leaf 컴포넌트 전용
   - 수동 CSS: Container/Composite 구조 + Foundation + 빌더 전용
   - Container/Composite는 skipCSSGeneration → 수동 CSS가 구조 담당
   ============================================ */

/* 레이어 순서 — preview/publish 는 명시 선언이 이것뿐이다 (builder 는 apps/builder/src/index.css). */
@layer preview-system, shared-tokens, builder-system, components, utilities;

/* ============================================
   THEME
   ============================================ */
@import "../theme-preview.css"; /* ADR-305: 빌더 chrome 테마 (builder-system.css) 를 싣지 않는 사용자 쪽 테마 진입 */
/* ADR-295: 사용자 컴포넌트 치수 토큰 \`--catalog-token-*\` 의 기본값 (desktop · 터치) — preview · publish 전용.
   빌더 문서는 생성 시트를 싣지 않으므로 이 토큰을 읽지 않는다 (ADR-305). */
@import "./theme/generated/theme-seed.generated.css";

/* ============================================
   JS 채널 전용이던 파일 — 종전 preview 문서에서 index.css 시트보다 앞에 실렸다 (모듈 평가 순서).
   같은 특이도에서 아래 블록들에 진다 (예: 수동 Button.css < generated/Button.css). 그 관계를 그대로 둔다.
   ============================================ */
@import "./Button.css";
@import "./generated/ActionButton.css";
@import "./generated/ActionButtonGroup.css";
@import "./generated/ActionBar.css";
@import "./generated/LinkButton.css";
@import "./generated/LabeledValue.css";
@import "./generated/RangeSlider.css";
@import "./generated/SegmentedControl.css";
@import "./generated/SegmentedControlItem.css";
@import "./generated/SelectBoxGroup.css";
@import "./generated/SelectBox.css";
@import "./Checkbox.css";
@import "./Radio.css";
@import "./generated/FileTrigger.css";
@import "./generated/DropZone.css";
@import "./generated/FileUpload.css";
@import "./generated/ImageCropper.css"; /* ADR-201: FileUpload compound 컨테이너 shell (column flex · gap). 미import 시 DOM 자식이 세로로 안 쌓여 Skia(factory style) 와 발산 */
@import "./ColorSwatch.css";
@import "../CollectionErrorState.css";
@import "./Tooltip.css";
@import "./ProgressBar.css";
@import "./Separator.css";
@import "./Breadcrumbs.css";
@import "./Link.css";
@import "./Toast.css";
@import "./generated/Toast.css"; /* 문서의 Toast 노드 (\`delegatedDom.tsx\` \`toast\` — class react-aria-Toast) 의 상자 · 칠. 수동 Toast.css 는 런타임 ToastRegion 안만 담당 (2026-10-12) */

/* ============================================
   종전 index.css 순서 (theme 제외) — 아래는 2026-09-16 이전 파일 그대로
   ============================================ */
@import "./base.css";
@import "./animations.css";

/* ============================================
   UTILITY LAYER - Base Dependencies (수동 유지)
   ============================================ */
@import "./utilities.css"; /* ADR-018: .button-base, .indicator, .inset */
@import "./forms.css"; /* depends on base.css */
@import "./overlays.css"; /* depends on animations.css */

/* ============================================
   CORE COMPONENTS — Leaf: Spec 자동 생성 / Container: 수동
   ============================================ */

/* Standalone Components (theme.css only) */
@import "./generated/Badge.css";
@import "./generated/Breadcrumbs.css";
@import "./generated/Button.css";
@import "./CalendarCommon.css"; /* Foundation 공유 — Spec 없음 */
@import "./generated/Link.css";
@import "./generated/Meter.css";
@import "./generated/ProgressBar.css"; /* ADR-059 Phase 4.4 — Spec 자동 생성 (forced-colors 포함) */
@import "./generated/Switch.css";
@import "./Switch.css";
@import "./generated/ToggleButton.css";

/* Standalone Components (base.css only) */
/* canonical page root. infrastructure class와 기본 box는 renderer + catalog-generated CSS가 소유한다. */
@import "./generated/Body.css";
/* ADR-171 Phase 6 2a — Card 슬롯. 파일은 ADR-912 cutover 때부터 있었으나 미import 였고,
   렌더러가 kebab 클래스를 emit 해 selector 도 미매칭이라 이중으로 죽어 있었다. 클래스 회귀를
   고치면서 함께 잇는다 (Phase 2 의 "dead CSS" 판정은 이 회귀의 결과였다).
   ADR-256 Phase 10 — S2 Content · Footer (Card · InlineAlert 공용). Card.css 앞에 둔다: Card 의
   \`.react-aria-Card .react-aria-Footer\` 등 배치 선언이 부품 자신의 같은 우선순위 선언 뒤에 와야 한다. */
@import "./generated/CardPreview.css";
@import "./generated/Content.css";
@import "./generated/Footer.css";
/* ADR-320 — FilterBar · FilterChip. */
@import "./generated/FilterBar.css";
@import "./generated/FilterChip.css";
/* ADR-318 — Resizable 분할창. */
@import "./generated/ResizablePanelGroup.css";
@import "./generated/ResizablePanel.css";
@import "./generated/ResizableHandle.css";
/* ADR-323 Phase 2 — Timeline · TimelineItem. */
@import "./generated/EventCalendar.css";
@import "./generated/EventCalendarView.css";
@import "./generated/Gantt.css";
@import "./generated/Timeline.css";
@import "./generated/TimelineItem.css";
/* ADR-321 — StepList · Step. */
@import "./generated/StepList.css";
@import "./generated/Step.css";
@import "./generated/Stepper.css";
@import "./generated/StepPanel.css";
@import "./generated/Rating.css";
@import "./generated/Card.css";
/* Nav — 생성 시트가 번들에 실리지 않아 catalog height 가 DOM 에 닿지 않았다 (2026-09-17, CHANGELOG). */
@import "./generated/Nav.css";
@import "./Content.css"; /* 구조 유틸리티 — Spec 없음 */
@import "./Field.css"; /* 구조 유틸리티 — Spec 없음 */
@import "./Group.css"; /* Container — skipCSSGeneration, 수동 CSS */

/* Standalone Components (no imports) */
@import "./generated/Icon.css";
@import "./generated/ColorSlider.css"; /* ADR-258: rule 정본 (옛 수동 ColorSlider.css 는 builder chrome 전용) */
@import "./generated/ColorWheel.css"; /* ADR-258: rule 정본 (옛 수동 ColorWheel.css 는 builder chrome 전용) */
@import "./generated/Pagination.css";
@import "./generated/Separator.css";

/* Form Controls */
@import "./generated/Description.css";
@import "./generated/FieldError.css";
@import "./generated/Input.css"; /* ADR-253: 입력칸의 정본 (base.css 수동 블록 대체). field sheet 들보다 앞 — 같은 특이도의 부모 배치 선언 (ComboBox · NumberField · SearchField 의 \`outline: none\` 등) 이 뒤에서 이긴다 */
@import "./generated/DateInput.css"; /* ADR-253: 날짜 입력 상자의 정본 (종전 \`.inset\` utility + 부모 delegation). field sheet 들보다 앞 */
@import "./Label.css";
@import "./generated/Checkbox.css";
@import "./generated/Radio.css";

/* Text primitives (ADR-058 Phase 1~3: Spec-First 전환) */
@import "./generated/Text.css";
@import "./generated/Heading.css";
@import "./generated/Paragraph.css";
@import "./generated/Kbd.css";
@import "./generated/Keyboard.css";
@import "./generated/Code.css";

/* ============================================
   COMPOSED COMPONENTS — Container: 수동 CSS 주도
   ============================================ */

/* Color Components */
@import "./generated/ColorSwatch.css";
@import "./generated/ColorArea.css"; /* ADR-258: rule 정본 (옛 수동 ColorArea.css 는 builder chrome 전용) */
@import "./generated/ColorThumb.css"; /* ADR-258: Color 조작기의 thumb */

/* Calendar Components */
@import "./generated/Calendar.css";
@import "./Calendar.css"; /* CalendarCell states + size-responsive inner elements */
@import "./generated/RangeCalendar.css"; /* 컨테이너 chrome (padding/gap/border) — ADR-151 B2: 미import 로 padding 0 발산 (Skia 262×256 vs CSS 238×230) */
@import "./RangeCalendar.css"; /* CalendarCell range-band states — 수동 유지 */

/* Group Components — skipCSSGeneration, 수동 CSS */
@import "./generated/CheckboxGroup.css";
@import "./generated/RadioGroup.css";
@import "./TagGroup.css";
@import "./generated/TagGroup.css"; /* ADR-297 Phase 3g: Tag 선택 · focus 상태 블록 (rule 에 생성 sheet 가 없다) */
@import "./generated/ToggleButtonGroup.css";
@import "./generated/Accordion.css";
@import "./generated/Carousel.css";
@import "./generated/CarouselSlide.css";
@import "./generated/CarouselTrack.css";

/* Simple Compositions */
@import "./generated/Disclosure.css";
@import "./generated/DisclosureHeader.css";
@import "./generated/Form.css";
@import "./generated/InlineAlert.css";
@import "./generated/IllustratedMessage.css";
@import "./generated/Tooltip.css";

/* ============================================
   COMPLEX COMPONENTS — Composite: 수동 CSS 주도
   ============================================ */

/* Text Input Components — skipCSSGeneration, 수동 CSS */
@import "./generated/TextField.css";
@import "./generated/OtpInput.css";
@import "./generated/TokenField.css";
@import "./generated/TokenInput.css";
@import "./generated/Token.css";
@import "./generated/Sheet.css";
@import "./generated/SheetBackdrop.css";
@import "./generated/SheetOverlay.css";
@import "./generated/SheetContent.css";
/* TextArea.css 는 생성하지 않는다 (2026-08-21) — canonical \`TextArea\` 는 DOM 에서 RAC
   \`TextField\` 컨테이너로 렌더되므로(\`binding.source.component = "TextField"\`)
   \`.react-aria-TextArea\` 컨테이너 selector 가 구조적으로 미매칭이었다. 시각은 바로 위
   TextField.css 가 담당하고, catalog \`COMPONENT_RULES_TABLE.TextArea\` 값은 Skia 가 소비한다.
   생성 게이트: packages/specs/scripts/generate-css.ts (binding 파생, 컴포넌트 목록 아님). */
@import "./generated/NumberField.css";
@import "./generated/SearchField.css";
@import "./generated/DateField.css";
@import "./generated/TimeField.css";

/* Collection Components */
@import "./generated/Chart.css"; /* ADR-194: --chart-series-N / --chart-axis / --chart-grid 팔레트. 미import 시 DOM 이 색 변수를 못 받아 currentColor 로 떨어지고 Skia(rule 직독)와 발산 */
@import "./generated/ListBox.css"; /* ADR-076: 컨테이너 base — containerStyles SSOT */
@import "./generated/ListBoxItem.css"; /* ADR-912: ListBoxItem virtual (childSpec inline emit 분리) — 수동 ListBox.css 이전 배치로 selection/theme override 순서 보존 */
@import "./generated/Header.css"; /* ADR-912 단계5 step4: Section Header virtual (구 ListBox.spec.childSpecs inline emit 분리) — ListBox/GridList/Menu/Tree section header flat selector. 수동 ListBox.css \`.react-aria-Header\` override 보다 먼저 배치(cascade 보존) */
@import "./ListBox.css"; /* ADR-076 §0-2: ListBoxItem base + complex selectors 수동 유지 */
@import "./generated/GridListItem.css"; /* catalog GridListItem rule 이 카드 variant 시각의 SSOT — 특히 quiet(배경·테두리 제거). 파일은 진작 생성되고 있었으나 어디서도 import 되지 않아 [data-variant] 규칙이 통째로 dead 였다(2026-08-22). 수동 GridList.css **앞**에 둔다: 동일 특이도(0,1,0) base 는 뒤에 오는 수동 규칙이 이기고(카드 flex-column 레이아웃 보존), variant 규칙(0,2,0)만 추가로 걸린다 */
@import "./GridList.css"; /* skipCSSGeneration: true — 수동 CSS가 구조 담당 */
@import "./generated/GridList.css"; /* ADR-297 Phase 3g: GridList focus · drop target 상태 블록 (rule 에 생성 sheet 가 없다) */

/* Overlay Components */
@import "./generated/Modal.css";
@import "./generated/Dialog.css";
@import "./generated/Popover.css";
@import "./generated/FieldLabel.css"; /* ADR-259 Phase 3: a field's label row */
@import "./Popover.css"; /* animations, placement, Dialog position:static override */

/* Advanced Color Components — skipCSSGeneration, 수동 CSS */
@import "./generated/ColorField.css";
@import "./ColorSwatchPicker.css";
@import "./generated/ColorSwatchPicker.css"; /* ADR-297 Phase 3g: 견본 항목 focus · 선택 상태 블록 (rule 에 생성 sheet 가 없다) */

/* Menu Components */
@import "./generated/Menu.css";
@import "./generated/MenuItem.css";
@import "./Menu.css"; /* 수동 보충 — 선택 표시 ::before (generator 가 pseudo content 미지원) */

/* Selection Components — skipCSSGeneration, 수동 CSS */
@import "./generated/Select.css";
@import "./generated/Cascader.css";
@import "./generated/CascaderItem.css";
@import "./generated/CascaderList.css";
@import "./generated/ComboBox.css";

/* Complex Pickers — skipCSSGeneration, 수동 CSS */
@import "./ColorPicker.css";
@import "./generated/DatePicker.css";
@import "./generated/DateRangePicker.css";

/* Navigation & Layout */
@import "./NavigationMenu.css";
@import "./generated/Slot.css";
@import "./generated/Tabs.css";
@import "./generated/SelectionIndicator.css";
@import "./generated/TabList.css";
@import "./generated/Tab.css";
@import "./generated/TabPanels.css";
@import "./generated/TabPanel.css";
@import "./TabsIndicator.css"; /* manual supplement — ::before + SelectionIndicator 패턴 */
@import "./generated/Toolbar.css"; /* ADR-059 Phase 4.5a — Spec 자동 생성 */
@import "./Tree.css"; /* Tier 3 — 수동 유지 (재귀 nesting, :has() 선택자) */
@import "./generated/Tree.css"; /* ADR-297 Phase 3g: Tree · TreeItem 상태 블록 (rule 에 생성 sheet 가 없다) */
/* ADR-300: S2 SideNav family (catalog rules) */
@import "./generated/SideNavPanel.css";
@import "./generated/SideNav.css";
@import "./generated/SideNavItem.css";
@import "./generated/SideNavItemLink.css";
@import "./generated/SideNavSection.css";
@import "./generated/SideNavHeader.css";

/* Data Display */
@import "./Table.css"; /* Tier 3 — 수동 유지 (가상 스크롤, column resizer) */
@import "./generated/Table.css"; /* ADR-297 Phase 3g: Table · Row · Cell 상태 블록 (rule 에 생성 sheet 가 없다) */
@import "./generated/Row.css"; /* ADR-297 Phase 3g: Row rule 의 상태 트리 (skipCSSGeneration — 상태 블록만) */
/* Slider: generated from Spec */
@import "./generated/Slider.css";
@import "./generated/SliderTrack.css";
@import "./generated/SliderTrackBar.css"; /* S2 upperTrack — 막대 노드 (2026-11-18) */
@import "./generated/SliderLabelContainer.css"; /* S2 labelContainer (2026-11-18) */
@import "./generated/SliderFieldInput.css"; /* S2 field input div (2026-11-18) */
@import "./generated/SliderOutput.css";
@import "./generated/SliderFill.css"; /* ADR-256 Phase 7c — RAC SliderFill 노드 */
/* SliderThumb.css 제거 (ADR-912 catalog cutover 2026-06-16): DOM thumb 은 부모 Slider.css 의
   \`.react-aria-Slider .react-aria-SliderThumb\` 규칙이 담당(RAC self-compose). 독립 SliderThumb.css 는
   삭제된 SliderThumbSpec 의 stale 산물(slider archetype grid 오상속) — 미import + 파일 삭제. */

/* Authored catalog state values, scoped to catalog node attributes. */
@import "./generated/CatalogStates.css";
@import "./generated/CatalogSkeleton.css"; /* ADR-314 — S2 Skeleton 로딩 모양 (catalog/rule/skeletonLook.ts) */
`;export{e as default};
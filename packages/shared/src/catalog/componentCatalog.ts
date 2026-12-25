/**
 * ADR-142 — `componentCatalog`: 6개 레지스트리(Component Panel / Factory / rendererMap /
 * getDefaultProps / BASE_TAG_SPEC_MAP / builder TAG_SPEC_MAP)를 대체하는 **단일 등록 SSOT**.
 *
 * - `kind: "primitive"` — leaf RAC/internal primitive. `binding` 으로 정의.
 * - `kind: "reusable"` — 조합 컴포넌트. `reusableId` → canonical reusable 문서. (family ① 없음)
 *
 * `family` + `cutover` 가 family 단위 atomic cutover 의 SSOT 축. 한 family 의 모든 entry 는
 * `cutover` 를 함께 거치며(legacy → cutting-over → catalog), 같은 family 안 혼재 금지(불변식 D).
 *
 * cutover 게이트(`cutover.ts::isCatalogCutover`)는 본 catalog 의 `cutover === "catalog"` entry
 * 에서 파생된다 — 단일 SSOT. family flip 은 여기 `cutover` 값을 바꾸는 것으로 발효.
 *
 * 설계: docs/adr/design/142-starter-spec-component-system-cutover-breakdown.md §3
 */

import {
  CHART_DESCRIPTORS,
  createChartInitialProps,
} from "@composition/rendering";
import { getPrimitiveBinding } from "./bindings";
import type {
  ComponentCatalogEntry,
  CutoverState,
  PanelMeta,
  PrimitiveBinding,
} from "./types";

/**
 * family ①(primitives/actions) 8 primitive entry.
 *
 * 전부 leaf primitive — reusable 문서 없음. Badge 는 inventory §3 "reusable" 분류를 실측으로
 * 정정한 internal source leaf(단일 styled box+text). Icon/Badge 는 internal source(RAC 아님).
 *
 * `cutover: "legacy"` — family ① flip(Phase 6) 시점에 일괄 `"catalog"` 로 전환(불변식 D atomic).
 */
function primitiveEntry(
  type: string,
  family: ComponentCatalogEntry["family"],
  cutover: CutoverState,
  // placeable: 기본 true. 동명 reusable entry 가 있는 type(Toolbar/Form)만 false —
  //   placeable 단일성 (ADR-148 HC#3: 같은 type 의 primitive/reusable 중 한쪽만 palette).
  panel: Omit<PanelMeta, "placeable"> & { placeable?: boolean },
): Extract<ComponentCatalogEntry, { kind: "primitive" }> {
  return {
    kind: "primitive",
    type,
    family,
    cutover,
    // (read when asked: a Publish tab holds the bindings of what its document uses — ADR-353)
    get binding() {
      return getPrimitiveBinding(type) as PrimitiveBinding;
    },
    panel: { ...panel, placeable: panel.placeable ?? true },
  };
}

/** `entry` with another panel — a spread would read its binding now. */
function withPanel(
  entry: ComponentCatalogEntry,
  panel: PanelMeta,
): ComponentCatalogEntry {
  const copy = Object.defineProperties(
    {},
    Object.getOwnPropertyDescriptors(entry),
  ) as ComponentCatalogEntry;
  return Object.assign(copy, { panel });
}

/**
 * ADR-148 Phase 1 — reusable(조합) entry 헬퍼. 인스턴스 canonical type 은 `"ref"` 이고
 * `type` 은 palette-facing 식별자다. 조합 트리는 `reusableId` 가 가리키는 Components page
 * origin 문서(데이터)가 보유 — 코드 정의 없음 (ADR-142 "조합=canonical reusable 문서").
 *
 * `cutover: "catalog"` 고정 (신경로 태생) — `CATALOG_CUTOVER_TYPES` 에 포함되지만
 * 인스턴스는 `type:"ref"` 라 cutover 게이트 실질 무영향 (동명 primitive 와 Set 중복 무해,
 * ADR-148 R6).
 */
function reusableEntry(
  type: string,
  family: ComponentCatalogEntry["family"],
  reusableId: string,
  panel: Omit<PanelMeta, "placeable">,
): Extract<ComponentCatalogEntry, { kind: "reusable" }> {
  return {
    kind: "reusable",
    type,
    family,
    cutover: "catalog",
    reusableId,
    panel: { ...panel, placeable: true },
  };
}

/**
 * ADR-142 family ① cutover 상태. **flip 발효 지점** — "catalog" 로 전환하면 8 type 이
 * CATALOG_CUTOVER_TYPES 에 들어가 DOM/Skia/Inspector 가 catalog generic 경로로 동시 발효
 * (불변식 D atomic). cross-check 통과 후 flip.
 */
const FAMILY_1_CUTOVER: CutoverState = "catalog";

const FAMILY_1_ENTRIES: ComponentCatalogEntry[] = [
  primitiveEntry("Button", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "button",
    icon: "MousePointer",
  }),
  primitiveEntry("LinkButton", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "link button",
    icon: "Link",
  }),
  primitiveEntry("ActionButton", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "action button",
    icon: "MousePointer",
  }),
  primitiveEntry("ActionButtonGroup", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "action button group",
    icon: "GroupIcon",
  }),
  primitiveEntry("ToggleButton", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "toggle button",
    icon: "ToggleLeft",
  }),
  primitiveEntry("ToggleButtonGroup", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "toggle button group",
    icon: "GroupIcon",
  }),
  // ADR-912 R7 G1-c (2026-06-15): 버튼 묶음 컨테이너. factory 가 자식 Button×2(Cancel/Save) 자동
  //   생성 → 런타임 항상 _hasChildren=true → spec render.shapes standalone box 분기 dead, 자식 Button
  //   self-draw (AvatarGroup/CardView/Pagination 동형). variant default 전부 transparent →
  //   buildCatalogShapes 투명 generic box shell. 시각 source = COMPONENT_RULES_TABLE.ButtonGroup.
  //   layout(flex/gap)은 factory props.style SSOT(ADR-907 Layer B). generate-css virtual = size별 gap
  //   제거(factory SSOT) + 빈 hover/pressed transparent 블록 noise 제거(AvatarGroup 동형, 시각 손실 0).
  primitiveEntry("ButtonGroup", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "button group",
    icon: "GroupIcon",
  }),
  // ADR-148 Phase 1: 동명 reusable entry(조합 생성·팔레트)가 placeable — primitive entry 는
  //   origin 내부 leaf 렌더·binding 소비 전용으로 placeable:false (placeable 단일성 HC#3).
  primitiveEntry("Toolbar", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "toolbar",
    icon: "Settings",
    placeable: false,
  }),
  primitiveEntry("Link", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "link",
    icon: "Link",
  }),
  primitiveEntry("Separator", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "separator",
    icon: "SeparatorHorizontal",
  }),
  primitiveEntry("Icon", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "icon",
    icon: "Smile",
  }),
  primitiveEntry("Badge", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "badge",
    icon: "Star",
  }),
  // ADR-912 위험군 해소(선행-3/4 deletion-risk → catalog 등록, 2026-06-04): TEXT_LEAF 순수 텍스트.
  //   rule(COMPONENT_RULES_TABLE.Text, fontSize+lineHeight 완비) + buildCatalogShapes generic 으로
  //   시각·측정 이전 → spec.render.shapes 의존 끊기. DOM 은 generic fallthrough(<p> + react-aria-Text).
  primitiveEntry("Text", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "text",
    icon: "Text",
  }),
  // ADR-912 위험군 해소(선행-4): TEXT_LEAF 동형(Text). rule textWeight 700(제목) / 400(본문) 완비.
  primitiveEntry("Heading", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "heading",
    icon: "Heading",
  }),
  primitiveEntry("Paragraph", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "paragraph",
    icon: "Pilcrow",
  }),
  // ADR-912 위험군 해소(선행-4): TEXT_LEAF box형 mono. rule fontFamily(mono) + textWeight 400.
  primitiveEntry("Code", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "code",
    icon: "Code",
  }),
  primitiveEntry("Kbd", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "keyboard key",
    icon: "Keyboard",
  }),
  // Keyboard — ADR-256 Phase 5g: a keyboard shortcut (RAC Keyboard — a MenuItem's shortcut). palette 미노출
  //   (2026-11-28 사용자 결정) — the MenuItem origin has it (its 「Shortcut」 role).
  primitiveEntry("Keyboard", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "keyboard shortcut",
    icon: "Keyboard",
  }),
  // ADR-912 위험군 해소(선행-6): field/form 라벨 leaf. TEXT_LEAF 동형(box+text generic),
  //   부모 의존 4단계 변형(label/necessity/align/nowrap)은 dispatch 이전 specProps 단이라 직교.
  //   rule textWeight 600 + lineHeight 완비로 drift 0.
  primitiveEntry("Label", "primitives", FAMILY_1_CUTOVER, {
    category: "forms",
    label: "label",
    icon: "Tag",
  }),
  // ADR-912 위험군 해소(선행-6): compound 보조 설명 leaf. TEXT_LEAF 동형(box+text generic),
  //   spec render.shapes 가 props 만 읽어 부모 변형 0 (Label 보다 단순). rule textWeight 400(보조
  //   텍스트 normal weight) + lineHeight 완비로 drift 0. 측정 결합(implicitStyles/ADR-147)은 측정
  //   layer 라 catalog 등록과 직교.
  primitiveEntry("Description", "primitives", FAMILY_1_CUTOVER, {
    category: "forms",
    label: "description",
    icon: "AlignLeft",
  }),
  // ADR-912 위험군 해소(선행-6): field/form validation 에러 메시지 leaf. TEXT_LEAF 동형(box+text
  //   generic), spec render.shapes 가 props 만 읽어 부모 데이터(invalid 상태) 의존 0 (Description 동형).
  //   rule textWeight 400 + negative 색 + height:0(isInlineText top/left) + lineHeight 완비로 drift 0.
  //   measure 는 부모 height 분기(utils.ts:2298)로 처리(TEXT_LEAF_TAGS 비멤버, catalog 직교).
  primitiveEntry("FieldError", "primitives", FAMILY_1_CUTOVER, {
    category: "forms",
    label: "field error",
    icon: "CircleAlert",
  }),
  // ADR-912 위험군 해소(선행-6): field 입력 영역 자식 leaf. rac source(RAC <Input> 이 부모 TextField
  //   controller slot 소비) → catalog cutover 후에도 DOM 은 <RAC.Input> 유지, Skia 는 buildCatalogShapes
  //   box+text. createInput 단독 factory 없음(field 자식 sub-part 전용). rule paddingX 보강(NaN/drift 방지).
  primitiveEntry("Input", "primitives", FAMILY_1_CUTOVER, {
    category: "forms",
    label: "input",
    icon: "TextCursorInput",
  }),
  // ADR-912 단계 5 선행-1: button-like RAC leaf (box+text generic, value-dependent 시각 없음)
  primitiveEntry("FileTrigger", "primitives", FAMILY_1_CUTOVER, {
    category: "forms",
    label: "file trigger",
    icon: "FileUp",
  }),
  primitiveEntry("ImageCropper", "primitives", FAMILY_1_CUTOVER, {
    category: "forms",
    label: "image cropper",
    icon: "ImageIcon",
  }),
  // ADR-201 Phase 3 (2026-09-17): 대용량 파일 업로드 compound (DropZone + FileTrigger + 파일 행).
  //   forms — DropZone/FileTrigger 와 같은 사용자 탐색 경로. 전송 엔진은 첫 파일 선택 시 lazy.
  primitiveEntry("FileUpload", "primitives", FAMILY_1_CUTOVER, {
    category: "forms",
    label: "file upload",
    icon: "CloudUpload",
  }),
  // ADR-314: S2 Skeleton — an element-less loading context around content (origin: sample content).
  primitiveEntry("Skeleton", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "skeleton",
    icon: "Loader",
  }),
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 ImageCoordinator — an element-less context revealing the
  //   Images in it together (origin: empty, content dropped in — as a placed Skeleton).
  primitiveEntry("ImageCoordinator", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "image coordinator",
    icon: "Images",
  }),
  // ADR-314 Phase 4: S2 SkeletonCollection — a CardView's loading items (origin: a Card template).
  primitiveEntry("SkeletonCollection", "primitives", FAMILY_1_CUTOVER, {
    category: "collections",
    label: "skeleton collection",
    icon: "Loader",
  }),
  // ADR-912 container shell 3 (2026-06-04): box형 시맨틱 컨테이너 leaf (internal source).
  //   catalog 등록으로 spec.render.shapes Skia fallback 제거 — 시각은 rule(COMPONENT_RULES_TABLE)
  //   + buildCatalogShapes generic box. DOM 은 generic fallback 경로(INTERNAL_RENDERERS 미등록)
  //   유지라 generated CSS diff 0. List 는 샘플 text 3줄 때문에 별도 보류(후속 판정).
  primitiveEntry("body", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "body",
    icon: "Layout",
  }),
  // (Section 은 2026-11-24 삭제 — `div` 상자였다. 시맨틱 요소는 frame 의 `elementType` 이 정한다.)
  primitiveEntry("Nav", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "navigation",
    icon: "Menu",
  }),
  // ADR-912 R7 G1-c (2026-06-15): 페이지네이션 컨테이너. factory 가 자식 Button×5(←/1/2/3/→) 자동
  //   생성 → 런타임 항상 _hasChildren=true → spec render.shapes standalone 버튼군 dead, 컨테이너
  //   box(flex row)만 live → buildCatalogShapes generic box shell 로 시각 대칭(AvatarGroup/CardView/
  //   표 동형). staticSelectors 7개(.pagination-controls / .react-aria-Button[data-current])는
  //   generate-css TEXT_LEAF_META.composition 으로 전달 → CSSGenerator emit(Link rootSelectors 선례).
  primitiveEntry("Pagination", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "pagination",
    icon: "ChevronsLeftRight",
  }),
  // ADR-912 §2-5 collapse 진입 proof slice (2026-06-10): Disclosure 컨테이너. SHELL_ONLY →
  //   spec.render.shapes `[]`(투명 레이아웃, Disclosure.spec.ts:181) → catalog 등록 후 Skia 는
  //   buildCatalogShapes generic 빈 shell(rule variants:{} → visual undefined → hasVisibleBg=false,
  //   buildCatalogShapes.ts:148) → spec `[]` 과 시각 대칭(둘 다 빈 box). DOM 은
  //   rendererMap.renderDisclosure 위임(DELEGATING_INTERNAL_RENDERERS, self-compose title 추출 +
  //   expand/collapse 보존 — generic 자식 재귀로는 깨짐). ProgressBar/Tabs/Breadcrumbs 동형 위임.
  //   6-registry collapse 의 첫 shell entry proof.
  primitiveEntry("Disclosure", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "disclosure",
    icon: "ChevronDown",
  }),
  // Accordion 그룹: Canvas와 생성 CSS는 COMPONENT_RULES_TABLE.Accordion을 소비하고,
  // DOM은 delegatedDom의 accordion 렌더러에서 RAC DisclosureGroup에 위임한다.
  primitiveEntry("Carousel", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "carousel",
    icon: "Images",
  }),
  primitiveEntry("CarouselTrack", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "carousel track",
    icon: "Columns2",
    placeable: false,
  }),
  primitiveEntry("CarouselSlide", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "carousel slide",
    icon: "Image",
    placeable: false,
  }),
  primitiveEntry("Accordion", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "accordion",
    icon: "ChevronDown",
  }),
  // ADR-912 internal 4 slice (2026-06-04): 인라인 알림 box leaf (internal source). catalog 등록으로
  //   spec.render.shapes Skia fallback 제거 — 시각은 rule(COMPONENT_RULES_TABLE.InlineAlert, 5 variant)
  //   + buildCatalogShapes generic box+border(shell, render.shapes 가 text 0 → 자식 Element 가
  //   heading/desc 담당). DOM 은 generic fallback(rendererMap 제거) + staticAttrs role="alert".
  // ADR-148 Phase 3: 동명 reusable entry(조합 생성·팔레트)가 placeable — primitive entry 는
  //   origin 내부 렌더·binding 소비 전용으로 placeable:false (placeable 단일성 HC#3, Toolbar 동형).
  primitiveEntry("InlineAlert", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "inline alert",
    icon: "AlertTriangle",
    placeable: false,
  }),
  // IllustratedMessage — S2 빈 상태 컨테이너. 2026-10-09 부터 그림 · 제목 · 설명은 자식 노드
  //   (Illustration · Heading · Description — 원본 `component-illustratedmessage`, 아래 reusable
  //   entry 가 palette). 이 entry 는 원본 루트의 type (placeable:false — InlineAlert 동형).
  primitiveEntry("IllustratedMessage", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "illustrated message",
    icon: "ImageIcon",
    placeable: false,
  }),
  // ADR-912 진로 1번 StatusLight proof slice (2026-06-06): 상태 표시 dot+label internal leaf.
  //   Skia 는 skiaPrimitive "status_light" escape(dot circle + text, replace — box 무의미),
  //   DOM 은 INTERNAL_RENDERERS["statuslight"](StatusLight.tsx, props.variant/size/children 소비).
  //   기존 dot primitive(isDot gate, Checkbox/Radio)와 별개 escape.
  // 2026-10-09 (사용자 「IllustratedMessage 제목 · 설명 노드 전환」 → 「(a) 로 진행」): the S2
  //   IllustratedMessage's svg picture — an Icon-family glyph (`Illustration.binding.ts`). Not in
  //   the palette: the IllustratedMessage origin holds one.
  primitiveEntry("Illustration", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "illustration",
    icon: "ImageIcon",
    placeable: false,
  }),
  primitiveEntry("ActionBar", "primitives", FAMILY_1_CUTOVER, {
    category: "buttons",
    label: "action bar",
    icon: "PanelBottom",
  }),
  primitiveEntry("LabeledValue", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "labeled value",
    icon: "Text",
  }),
  primitiveEntry("StatusLight", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "status light",
    icon: "CircleDot",
  }),
  // ADR-912 진로 1번 Avatar proof slice (2026-06-06): 사용자 아바타 circle+image internal leaf.
  //   Skia 는 skiaPrimitive "avatar" escape(circle bg + image|initials, replace — buildCatalogShapes
  //   image 미지원), DOM 은 INTERNAL_RENDERERS["avatar"](Avatar.tsx, props.src/initials/size 소비).
  //   src/initials 가 자식 Element 아닌 props(factory children:[]) → generic fallback 미적용, 어댑터 필수.
  primitiveEntry("Avatar", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "avatar",
    icon: "CircleUser",
  }),
  // ADR-912 진로 1번 ProgressCircle proof slice (value-fill, 2026-06-06): 원형 진행률 internal leaf.
  //   Skia 는 skiaPrimitive "value_fill_arc" escape(track arc 360° + value 비례 indicator arc, replace —
  //   buildCatalogShapes arc 미지원), DOM 은 INTERNAL_RENDERERS["progresscircle"](ProgressCircle.tsx,
  //   props.value/size/isIndeterminate 소비, SVG circle stroke-dasharray). value/size 가 자식 Element 아닌
  //   props(factory children:[]) → generic fallback 미적용, 어댑터 필수(Avatar circle escape 동형).
  primitiveEntry("ProgressCircle", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "progress circle",
    icon: "CircleDashed",
  }),
  // 2026-11-18: S2 DisclosureHeader — the row (`div` flex) around a Disclosure's title Heading
  //   (palette 미노출 — the Disclosure origin has it).
  primitiveEntry("DisclosureHeader", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "disclosure header",
    icon: "Rows3",
  }),
  // ADR-256 Phase 8c: RAC DisclosurePanel — a Disclosure's panel (palette 미노출).
  primitiveEntry("DisclosurePanel", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "disclosure panel",
    icon: "Rows3",
  }),
  // ADR-256 Phase 9: a Calendar month block's `header` (container — the nav Buttons and the
  //   CalendarHeading are its author nodes; palette 미노출).
  primitiveEntry("CalendarHeader", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar header",
    icon: "ChevronsLeftRight",
  }),
  // ADR-256 Phase 9: RAC CalendarGrid — its month block's grid (its child is the cell template RAC
  //   draws per date); the Canvas grid primitive draws the cells from the calendar model (palette 미노출).
  primitiveEntry("CalendarGrid", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar grid",
    icon: "CalendarDays",
  }),
  // ADR-256 Phase 9: a Calendar's month block (repeat template), its RAC CalendarHeading and the
  //   grid's RAC CalendarCell (repeat template) — palette 미노출 (the Calendar origins hold them).
  primitiveEntry("CalendarMonth", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar month",
    icon: "CalendarRange",
  }),
  primitiveEntry("CalendarHeading", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar heading",
    icon: "Heading",
  }),
  primitiveEntry("CalendarCell", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar cell",
    icon: "Square",
  }),
  // ADR-256 Phase 9 (Decision 13): the weekday cell and date segment templates (palette 미노출).
  primitiveEntry("CalendarHeaderCell", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar header cell",
    icon: "Square",
  }),
  primitiveEntry("DateSegment", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "date segment",
    icon: "Square",
  }),
  // ADR-256 Phase 9: RAC's month · year pickers (palette 밖 원본 — a calendar header's insert list).
  primitiveEntry("CalendarMonthPicker", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar month picker",
    icon: "CalendarDays",
  }),
  primitiveEntry("CalendarYearPicker", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "calendar year picker",
    icon: "CalendarRange",
  }),
  // ADR-912 deletion-risk(date): DateInput leaf (datefield_segments replace — input box + border +
  //   세그먼트 placeholder text + picker icon). DateInput.spec render.shapes 가 유일 Skia source 였던
  //   차단 해소 — escape 로 이전. DOM 은 부모 DateField/TimeField/DatePicker/DateRangePicker self-compose
  //   (`<DateInput>{(segment)=>...}`)가 흡수, children 미렌더 → DateInput DOM 독립 노드 0(catalog 등록
  //   후에도 DOM 변화 없음, INTERNAL_RENDERERS 미등록 → cutover generic 320 PrimitiveComponent=undefined
  //   → 블록 skip). controller 0 self-render(static placeholder, CalendarGrid 동형).
  primitiveEntry("DateInput", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "date input",
    icon: "Calendar",
  }),
  // ADR-912 R6 (2026-06-15): Card 본체 S2 재설계 catalog cutover. 구 Card.spec(비표준 cardType/
  //   isQuiet 분기, skipCSSGeneration:false → 자체 Card.css)을 제거하고 S2 정본 variant 모델
  //   (primary/secondary/tertiary/quiet)로 재생성 — quiet=transparent base 로 isQuiet boolean 흡수,
  //   isSelected→selectedBorder accent. 시각 source = COMPONENT_RULES_TABLE.Card(variants 4종 fill).
  //   Skia=buildCatalogShapes shell(컨테이너 _hasChildren → bg+border 만, 자식 Element 가 내용 렌더),
  //   DOM=react-aria-Card[data-variant] generic. layout=factory props.style(ADR-907 Layer B). palette
  //   노출(기존 PALETTE_ONLY overlay → catalog entry.panel 파생으로 전환, category layout). R2 TreeItem
  //   패턴(제거→레퍼런스 재생성)의 컨테이너 적용 사례.
  // ADR-148 Phase 3: 동명 reusable entry(조합 생성·팔레트)가 placeable — primitive entry 는
  //   origin 내부 렌더·binding 소비 전용으로 placeable:false (placeable 단일성 HC#3, Toolbar 동형).
  primitiveEntry("Card", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "card",
    icon: "AppWindowMac",
    placeable: false,
  }),
  // ADR-912 childSpec→catalog cutover (2026-06-15): Card 4 자식 슬롯 컨테이너 일괄 (CardHeader/
  //   CardContent/CardFooter/CardPreview). Card.spec.childSpecs(ADR-094 expandChildSpecs) 경로로
  //   TAG_SPEC_MAP/Taffy 자동 등록 + Card.css embedded CSS 였던 것을 catalog 로 전환 — Skia 는
  //   buildCatalogShapes shell(투명, rule variants:{} → fill 없음, render.shapes []와 동일), DOM 은
  //   부모 Card 자식 재귀로 generic `<div>`. layout(flex/row|column/gap/width)은 factory props.style
  //   복귀(ADR-092 가 spec containerStyles 로 이관했던 것 — Skia/Taffy 직접 read). FormField
  //   동형. DisclosureHeader/Content sub-part 선례 동일 — category "structure", palette
  //   비노출(Card 자식, ComponentList 미등록 → 단독 배치 안 함).
  // ADR-256 Phase 10 (2026-10-11): S2 `Content` · `Footer` — shared sections (a Card's body and
  //   action row, an InlineAlert's body); were CardContent · CardFooter, CardHeader removed.
  primitiveEntry("Content", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "content",
    icon: "AlignLeft",
  }),
  primitiveEntry("Footer", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "footer",
    icon: "PanelBottom",
  }),
  // ADR-318: Resizable 분할창 — the Group is placed (layout); its Panels · Handles live in it only.
  primitiveEntry("ResizablePanelGroup", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "resizable panels",
    icon: "Columns2",
  }),
  primitiveEntry("ResizablePanel", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "resizable panel",
    icon: "PanelLeft",
  }),
  primitiveEntry("ResizableHandle", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "resizable handle",
    icon: "GripHorizontal",
  }),
  primitiveEntry("CardPreview", "primitives", FAMILY_1_CUTOVER, {
    category: "structure",
    label: "card preview",
    icon: "Image",
  }),
  // ADR-912 R7 G1-a/b (2026-06-15): container shell 3종 catalog cutover (AvatarGroup/CardView/
  //   옛 둘째 표 type). 각 spec(skipCSSGeneration:false → 자체 generated/{X}.css)을 generate-css virtual
  //   로 DOM CSS source 이전(R7 G1-a/b) 후 catalog 등록 — Skia 시각도 spec.render.shapes →
  //   buildCatalogShapes generic box shell 로 이전(isCatalogCutover 게이트 활성). 시각 source =
  //   COMPONENT_RULES_TABLE.{X}. layout 은 factory props.style SSOT(ADR-907 Layer B). DOM 은 전용
  //   rendererMap(renderAvatarGroup/renderCardView/옛 표 renderer) 유지 — INTERNAL_RENDERERS 미등록
  //   + cutoverTypes 미포함 → generic 전환 아님(전용 렌더러 inline style 이 DOM 시각, generated CSS
  //   보조). catalog entry 는 Skia 게이트 활성 + palette source 목적. Card 본체(R6) 동형.
  //   옛 둘째 표 type 은 isQuiet boolean → variant:quiet 흡수(S2 정본 variant 모델, D2 BC 사용자 승인 — ADR-277 로 삭제).
  // 2026-10-21: Avatar 옆 (content) — 팔레트 overlay 가 content 로 덮어쓰던 값을 catalog 에 정정.
  primitiveEntry("AvatarGroup", "primitives", FAMILY_1_CUTOVER, {
    category: "content",
    label: "avatar group",
    icon: "Users",
  }),
  primitiveEntry("CardView", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "card view",
    // 2026-10-21: 팔레트 overlay 가 쓰던 Grid (LayoutGrid 는 builder ICON_MAP 에 없다).
    icon: "Grid",
  }),
  // ADR-209: canonical primitive 는 하나, 저작 진입점만 6종으로 분리.
  primitiveEntry("Chart", "primitives", FAMILY_1_CUTOVER, {
    category: "charts",
    creationVariants: CHART_DESCRIPTORS.map((descriptor) => ({
      ...descriptor,
      initialProps: {
        ...createChartInitialProps(descriptor.chartType, descriptor.paletteId),
      },
    })),
    label: "chart",
    icon: "BarChart3",
  }),
  // ADR-912 catalog cutover (Table 자식 트리 Skia 대칭, 2026-06-25 — 당시의 둘째 표 type factory,
  //   ADR-277 에서 Table 로 통합): Table 이 생성하는 canonical 자식 5종. catalog 미등록 시 buildSpecNodeData:994(!spec &&
  //   !isCatalogCutover → return null)에서 Skia scene node 가 통째로 버려져 헤더/행/텍스트가 Skia 에
  //   안 그려졌다(Preview 는 옛 표 renderer 가 직접 div 렌더 → CSS↔Skia 비대칭). 등록으로
  //   isCatalogCutover → buildCatalogShapesOrPrimitive(box+text), resolveSkiaRule(COMPONENT_RULES_TABLE)
  //   시각값(Column/Cell padding 8px / Column fontWeight 600) + buildCatalogShapes text 분기
  //   (props.children → text shape)로 Skia 렌더. DOM 은 옛 표 renderer self-compose(독립 노드 0)라
  //   변화 0. **PALETTE_ORDER 미포함**(Table 전용 자식, 단독 배치 불가 — TableCell/TableRow
  //   동형). factory creator 없음(Table definition 이 자식 생성) → placeable 집합 외 → 불변식 B
  //   (rendererMap/getDefaultProps) 대상 아님.
  primitiveEntry("TableHeader", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "table header",
    icon: "Table",
  }),
  primitiveEntry("TableBody", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "table body",
    icon: "Table",
  }),
  // ADR-315 Phase 5 증분 5c — 합계 행의 바닥글 (Table 「Totals row」 스위치가 넣는다).
  primitiveEntry("TableFooter", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "table footer",
    icon: "Table",
  }),
  primitiveEntry("Column", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "column",
    icon: "Columns3",
  }),
  primitiveEntry("Row", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "row",
    icon: "Rows3",
  }),
  primitiveEntry("Cell", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "cell",
    icon: "Table",
  }),
];

/**
 * ADR-142 family ②(fields) cutover 상태. 7 RAC-backed primitive(inventory §2-1).
 * field 는 RAC 가 Label/Input slot 을 합성하는 leaf primitive — 자식 Element(Label/Input)는
 * canonical children 트리, Skia 는 `buildCatalogShapes` 의 `_hasChildren` 빈 box shell 로 흡수.
 */
const FAMILY_2_CUTOVER: CutoverState = "catalog";

const FAMILY_2_ENTRIES: ComponentCatalogEntry[] = [
  primitiveEntry("TokenField", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "token field",
    icon: "Tags",
  }),
  primitiveEntry("TokenInput", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "token input",
    icon: "Tags",
    placeable: false,
  }),
  primitiveEntry("Token", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "token",
    icon: "Tag",
    placeable: false,
  }),
  // 비밀번호 칸은 TextField 의 `type="password"` 다 (보기 · 숨기기 버튼은 그 값이 나타낸다 —
  //   `bindingMaps.passwordToggle`). 별도 타입 · 원본 · 팔레트 항목은 없다 — Design 의 Input type 으로 고른다.
  primitiveEntry("TextField", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "text field",
    icon: "RectangleEllipsis",
  }),
  primitiveEntry("OtpInput", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "OTP input",
    icon: "Hash",
  }),
  // ADR-912 단계 5 선행-1: multi-line field RAC leaf (box+text generic, _hasChildren shell)
  primitiveEntry("TextArea", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "text area",
    icon: "RectangleEllipsis",
  }),
  primitiveEntry("NumberField", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "number field",
    icon: "Hash",
  }),
  primitiveEntry("SearchField", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "search field",
    icon: "Search",
  }),
  // Autocomplete — ADR-256 Phase 6g: RAC Autocomplete (a text field filtering the collection
  //   beside it — the reference's `Autocomplete > SearchField + ListBox`). No element of its own.
  primitiveEntry("Autocomplete", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "autocomplete",
    icon: "TextSearch",
  }),
  primitiveEntry("DateField", "fields", FAMILY_2_CUTOVER, {
    category: "dateTime",
    label: "date field",
    icon: "CalendarCheck",
  }),
  primitiveEntry("TimeField", "fields", FAMILY_2_CUTOVER, {
    category: "dateTime",
    label: "time field",
    icon: "Clock2",
  }),
  primitiveEntry("ColorField", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "color field",
    icon: "Palette",
  }),
  // ADR-148 Phase 1: 동명 reusable entry 가 placeable — placeable 단일성 (Toolbar 동형).
  primitiveEntry("Form", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "form",
    icon: "GroupIcon",
    placeable: false,
  }),
  // ADR-912 6 registry collapse T1 (catalog 미등록 spec cutover 첫 slice, 2026-06-11): 데이터 매핑
  //   internal leaf. render.shapes `() => []`(Skia 0 shape) → escape 불필요, generic 0 shape.
  //   palette 미노출(데이터 매핑 — PALETTE_ORDER 비포함, sub-part/leaf 24 미노출 패턴). DOM 은
  //   rendererMap.Field=renderDataField 위임(DELEGATING — 부모 value lookup + childrenByParent).
  //   catalog 등록 목적은 isCatalogSkiaCutover 게이트 통과 — spec 삭제 후에도 Skia 빈 노드 정상 처리.
  primitiveEntry("Field", "fields", FAMILY_2_CUTOVER, {
    category: "forms",
    label: "field",
    icon: "Tag",
  }),
];

/**
 * ADR-142 family ③(selection) cutover 상태. Checkbox/Radio/Switch/Slider + Group 6개.
 * Checkbox/Radio/Switch 는 indicator(box/circle/track+thumb)를 `skiaPrimitive` draw module 로
 * 그린다(box+text 표현 불가). Slider 는 track/thumb 을 자식 SliderTrack/Thumb sub-part 가
 * 그리므로 skiaPrimitive 불필요. Group 은 자식 옵션 컨테이너(_hasChildren 빈 box shell).
 */
const FAMILY_3_CUTOVER: CutoverState = "catalog";

const FAMILY_3_ENTRIES: ComponentCatalogEntry[] = [
  primitiveEntry("Checkbox", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "checkbox",
    icon: "SquareCheck",
  }),
  primitiveEntry("CheckboxGroup", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "checkbox group",
    icon: "GroupIcon",
  }),
  // CheckboxItems · RadioItems — ADR-251: 그룹의 항목 묶음 상자 (TagList 동형). 그룹 template 이
  //   만들고 DOM 은 그룹이 self-compose 하는 `div.*-items` 하나. palette 비노출 sub-part.
  primitiveEntry("CheckboxItems", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "checkbox items",
    icon: "GroupIcon",
    placeable: false,
  }),
  primitiveEntry("RadioItems", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "radio items",
    icon: "GroupIcon",
    placeable: false,
  }),
  // ADR-259 Phase 3: a field's label row (S2 FieldLabel — Label + ContextualHelp). The field's
  //   "Contextual Help" command makes it; palette 비노출 sub-part.
  primitiveEntry("RangeSlider", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "range slider",
    icon: "SlidersHorizontal",
    placeable: false,
  }),
  primitiveEntry("SegmentedControl", "selection", FAMILY_3_CUTOVER, {
    category: "buttons",
    label: "segmented control",
    icon: "GroupIcon",
    placeable: false,
  }),
  primitiveEntry("SegmentedControlItem", "selection", FAMILY_3_CUTOVER, {
    category: "buttons",
    label: "segmented control item",
    icon: "MousePointer",
    placeable: false,
  }),
  primitiveEntry("FieldLabel", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "field label",
    icon: "GroupIcon",
    placeable: false,
  }),
  // CheckboxIndicator · RadioIndicator · SwitchIndicator — toggle 의 indicator 상자 (2026-10-04, RadioItems
  //   동형). Checkbox · Radio · Switch template 의 첫 자식, DOM 은 부모 RAC 가 그린다. palette 비노출.
  // CheckboxButton — ADR-256 Phase 3: Checkbox 의 누르는 자리 (RAC CheckboxButton — indicator 와 글자를
  //   품는 label). Checkbox template 이 만든다. palette 비노출 (필수 부품).
  primitiveEntry("CheckboxButton", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "checkbox button",
    icon: "SquareCheck",
    placeable: false,
  }),
  primitiveEntry("CheckboxIndicator", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "checkbox indicator",
    icon: "SquareCheck",
    placeable: false,
  }),
  // RadioButton — ADR-256 Phase 3: Radio 의 누르는 자리 (RAC RadioButton). palette 비노출 (필수 부품).
  primitiveEntry("RadioButton", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "radio button",
    icon: "Circle",
    placeable: false,
  }),
  primitiveEntry("RadioIndicator", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "radio indicator",
    icon: "Circle",
    placeable: false,
  }),
  // SwitchButton — ADR-256 Phase 3: Switch 의 누르는 자리 (RAC SwitchButton). palette 비노출 (필수 부품).
  primitiveEntry("SwitchButton", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "switch button",
    icon: "ToggleRight",
    placeable: false,
  }),
  primitiveEntry("SwitchIndicator", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "switch indicator",
    icon: "ToggleRight",
    placeable: false,
  }),
  primitiveEntry("Radio", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "radio",
    icon: "Circle",
  }),
  primitiveEntry("RadioGroup", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "radio group",
    icon: "GroupIcon",
  }),
  primitiveEntry("Switch", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "switch",
    icon: "ToggleRight",
  }),
  primitiveEntry("Slider", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider",
    icon: "SlidersHorizontal",
  }),
  // ADR-321 Phase 4: Spectrum Rating — beside Slider (its input is a RAC Slider, Phase 5).
  primitiveEntry("Rating", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "rating",
    icon: "Star",
  }),
  // ProgressBar — 진행률 표시. ADR-256 Phase 7a: 노드 트리 (Label + 값 글자 {valueText} + track >
  //   fill {percentage}%) — DOM 은 RAC ProgressBar 가 자식 노드를 순서대로, Canvas 는 부품이 각자 칠.
  primitiveEntry("ProgressBar", "selection", FAMILY_3_CUTOVER, {
    category: "content",
    label: "progress bar",
    icon: "BarChart3",
  }),
  // Meter — 측정값 표시. ADR-256 Phase 7b: ProgressBar 와 같은 노드 트리 (variant 4색 · indeterminate 없음).
  // 2026-10-21: 값 표시 — ProgressBar 옆 (content). 입력이 아니다.
  primitiveEntry("Meter", "selection", FAMILY_3_CUTOVER, {
    category: "content",
    label: "meter",
    icon: "Gauge",
  }),
  // ProgressBar 의 track (ADR-256 Phase 7a — DOM `div.bar`, fill 노드와 자유 내용을 담는다). palette 미노출.
  primitiveEntry("ProgressBarTrack", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "progress bar track",
    icon: "BarChart3",
  }),
  // ADR-256 Phase 7a: the filled part of a ProgressBar's track (the reference `div.fill`, its width
  //   the template binding `{percentage}%`). Palette 미노출 — ProgressBar 원본의 부품.
  primitiveEntry("ProgressBarFill", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "progress bar fill",
    icon: "BarChart3",
  }),
  // Meter 의 track (ADR-256 Phase 7b — DOM `div.bar`, fill 노드와 자유 내용). palette 미노출.
  primitiveEntry("MeterTrack", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "meter track",
    icon: "BarChart3",
  }),
  // ADR-256 Phase 7b: the filled part of a Meter's track (`div.fill`, its width `{percentage}%`).
  primitiveEntry("MeterFill", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "meter fill",
    icon: "BarChart3",
  }),
  // Slider 의 track (ADR-256 Phase 7c — RAC SliderTrack, 자기 상자가 막대 · SliderFill + SliderThumb 를 담는다). palette 미노출.
  primitiveEntry("SliderTrack", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider track",
    icon: "SlidersHorizontal",
  }),
  // S2 `upperTrack` (2026-11-18): the bar in a Slider's track row, holding its SliderFill (palette 미노출).
  primitiveEntry("SliderTrackBar", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider track bar",
    icon: "SlidersHorizontal",
  }),
  // S2 `labelContainer` · field input `div` (2026-11-18): a Slider's label · input rows (palette 미노출).
  primitiveEntry("SliderLabelContainer", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider label container",
    icon: "SlidersHorizontal",
  }),
  primitiveEntry("SliderFieldInput", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider field input",
    icon: "SlidersHorizontal",
  }),
  // ADR-256 Phase 7c: RAC SliderFill — the filled part of a Slider's track (palette 미노출).
  primitiveEntry("SliderFill", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider fill",
    icon: "SlidersHorizontal",
  }),
  // Slider 의 핸들 (ADR-256 Phase 7c — RAC SliderThumb, Canvas 는 `slider_thumb` 로 자기 상자에 원 + 링). palette 미노출.
  primitiveEntry("SliderThumb", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider thumb",
    icon: "SlidersHorizontal",
  }),
  // ADR-912 value-label 군 (2026-06-11): Meter/ProgressBar/Slider 의 value text leaf.
  //   palette 미노출(ComponentList 가 부모만 등록) — catalog 등록은 Skia generic 경로
  //   (buildCatalogShapes text) 진입용. 부모가 resolveProgressProps/factory 로
  //   children=formatted value 주입(buildSpecNodeData.ts:578) → 자식이 rule.variants(text color)
  //   + sizes(fontSize/lineHeight)로 text 그림. DOM 은 부모 RAC 가 value label self-compose.
  //   Track sub-part 동형 — spec 삭제 후 isCatalogSkiaCutover 게이트(buildSpecNodeData.ts:932)
  //   통과로 value text Skia 보존(미발효 시 return null → value 소실).
  primitiveEntry("MeterValue", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "meter value",
    icon: "Gauge",
  }),
  primitiveEntry("ProgressBarValue", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "progress bar value",
    icon: "BarChart3",
  }),
  primitiveEntry("SliderOutput", "selection", FAMILY_3_CUTOVER, {
    category: "forms",
    label: "slider output",
    icon: "SlidersHorizontal",
  }),
];

/**
 * ADR-142 family ④(collections) cutover 상태. 7 collection(ListBox/Menu/Select/ComboBox/
 * Tabs/TagGroup/GridList).
 *
 * **ListBox — Skia generic 발효 (skiaLegacy 제거, ADR-912 선행 작업 2026-06-03)**: ListBox
 *   render.shapes 는 이미 container shell(bg roundRect + border)만 반환하고(ADR-146,
 *   ListBox.spec.ts:340-342), data row paint 는 ADR-146/147 row projection renderer
 *   (canvasSceneNode.ts:appendListBoxRowProjection)가 각 행을 독립 Skia 노드로 그린다 — 즉
 *   items 배열 순회가 render.shapes 안에 없다. buildCatalogShapes 가 동일 정본 table
 *   (componentRulesTable ListBox rule)의 variant fill + border 로 같은 shell 을 그려 시각 동등
 *   (text 없음 → text 미렌더). row projection 경로는 컨테이너 cutover 와 직교(불변).
 *
 * **7 collection 전부 Skia generic 발효 완료 (ADR-912 단계 4, 2026-06-03~04)**:
 *   - data-bound row 순회형(GridList/Table) → row projection(canvasSceneNode appendXxxRowProjection)이
 *     각 행/셀을 독립 Skia 노드로 그림. 컨테이너 shell 은 buildCatalogShapes.
 *   - trigger-overlay(Select/ComboBox) + factory-child(Tabs/TagGroup) → C2(rule fill 정렬) +
 *     C3(SYNTHETIC text 차단)만으로 발효(row 순회 없음).
 *   - Menu(2026-06-04) → 캔버스에서 trigger Button 동형(SYNTHETIC 아님, items SSOT). C3·projector
 *     불필요. RAC 표준 MenuTrigger>Button+Popover>Menu — Skia 초기 시각 = trigger Button = Preview 초기.
 *   DOM(Preview)/Inspector 는 RAC items 자동 합성으로 이미 catalog generic. skiaLegacy 0건.
 */
const FAMILY_4_CUTOVER: CutoverState = "catalog";

const FAMILY_4_ENTRIES: ComponentCatalogEntry[] = [
  primitiveEntry("SelectBoxGroup", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "select box group",
    icon: "LayoutGrid",
  }),
  primitiveEntry("SelectBox", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "select box",
    icon: "Square",
    placeable: false,
  }),
  // ListBox — Skia generic 발효(skiaLegacy 미설정): shell 은 buildCatalogShapes, data row 는
  //   row projection(canvasSceneNode) 별도 경로. ADR-912 선행 collection proof.
  primitiveEntry("ListBox", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "list box",
    icon: "ListIcon",
  }),
  // ADR-912 collection sub-part cutover (2026-06-14): ListBoxItem catalog cutover.
  //   ListBox projection(appendListBoxRowProjection → ListBoxItem SceneNode)의 행 self-render 가
  //   spec.render.shapes(selection bg + icon + label fw600 + description neutral-subdued + check)
  //   였다 → rule + listbox_item skiaPrimitive(replace — multi-slot 행, gridlist_card 선례 동형)
  //   으로 이전. icon/label/description/selection 분기는 projection 이 icon/children/description/
  //   isSelected 보편 주입(ADR-142 §3). canonical 문서에 element 없음(projection 전용) → DOM 변화
  //   0, Skia 대칭(spec 의존 끊기 = step 4 삭제 안전) 한정.
  primitiveEntry("ListBoxItem", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "list box item",
    icon: "ListIcon",
  }),
  // ADR-238 Phase 2 — 목록 section 층 (RAC section + Header). 팔레트 배치 대상이 아니다 — 목록의 Slot "+"
  //   (section origin) 와 section 이 섞인 정적 `items` 이관이 만든다.
  primitiveEntry("ListBoxSection", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "list box section",
    icon: "ListIcon",
    placeable: false,
  }),
  primitiveEntry("MenuSection", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "menu section",
    icon: "ListIcon",
    placeable: false,
  }),
  primitiveEntry("GridListSection", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "grid list section",
    icon: "ListIcon",
    placeable: false,
  }),
  primitiveEntry("Header", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "section header",
    icon: "Heading",
    placeable: false,
  }),
  // ADR-912 단계 4 (비-data-bound 4종 Skia generic 발효, 2026-06-03): Select/ComboBox/Tabs/
  //   TagGroup 의 skiaLegacy 제거 → isCatalogSkiaCutover=true → buildCatalogShapes 경로.
  //   안전 3계약 동반 land: C2(rule fill 정렬 — Tabs/TagGroup default variant 컨테이너 shell
  //   transparent+border 제거, componentRulesTable.ts) + C3(text 중복 방지 — SYNTHETIC 컨테이너
  //   shell-only propsView, buildSpecNodeData buildCatalogShapesOrPrimitive). 이들은
  //   trigger-overlay(Select/ComboBox) / factory-child(Tabs/TagGroup)라 row 순회 없음 → C1
  //   projector 불필요. Select/ComboBox 컨테이너 rule variants:{} 빈값(의도된 transparent, 자식
  //   trigger 가 bg/border 담당) → C2 변경 0.
  primitiveEntry("Select", "collections", FAMILY_4_CUTOVER, {
    category: "forms",
    label: "select",
    icon: "ChevronDown",
  }),
  // ADR-912 R1 Select family rebuild (2026-06-12): field-trigger 공용 sub-part — value text /
  //   icon glyph. palette 비노출(PALETTE_ORDER 비포함 sub-part). Skia=generic text + icon_font
  //   escape. (trigger 상자 `SelectTrigger` 는 ADR-256 Phase 6b 에서 RAC `Group` 노드로 바뀌고
  //   type 은 2026-10-09 삭제 — 사용자 승인.)
  primitiveEntry("SelectValue", "collections", FAMILY_4_CUTOVER, {
    category: "forms",
    label: "select value",
    icon: "ChevronDown",
  }),
  primitiveEntry("ComboBox", "collections", FAMILY_4_CUTOVER, {
    category: "forms",
    label: "combo box",
    icon: "ChevronDown",
  }),
  // ADR-322 Phase 1: Cascader — a field drilling into a hierarchy (Select's closed field), and its
  //   nested items (the hierarchy — not drawn while closed). Palette beside ComboBox.
  primitiveEntry("Cascader", "collections", FAMILY_4_CUTOVER, {
    category: "forms",
    label: "cascader",
    icon: "ChevronDown",
  }),
  primitiveEntry("CascaderItem", "collections", FAMILY_4_CUTOVER, {
    category: "forms",
    label: "cascader item",
    icon: "ChevronDown",
  }),
  // ADR-326 §4.1: the level list box in the Cascader's Popover (its items sit in it).
  primitiveEntry("CascaderList", "collections", FAMILY_4_CUTOVER, {
    category: "forms",
    label: "cascader list",
    icon: "ChevronDown",
  }),
  primitiveEntry("Tabs", "collections", FAMILY_4_CUTOVER, {
    category: "layout",
    label: "tabs",
    icon: "AppWindow",
  }),
  // ADR-912 projection 3 cutover (2026-06-15): Tab/TabList projection sub-part. Tabs projection
  //   (appendTabRowProjection → Tab/TabList SceneNode)의 탭/컨테이너 self-render 가
  //   spec.render.shapes(Tab=라벨 text + 선택 accent indicator / TabList=하단/우측 구분선 line)였다 →
  //   rule + tab_indicator(append) / tablist_divider(append) escape 로 이전. canonical 문서에
  //   element 없음(propagation 으로 TabList.props.items + projection 전용 SceneNode) → DOM 변화 0,
  //   Skia 대칭(spec 의존 끊기 = step 4 삭제 안전) 한정. palette 비노출(PALETTE_ORDER 미포함, TableCell/
  //   TableRow 동형 — projection 데이터, 단독 배치 불가).
  primitiveEntry("Tab", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "tab",
    icon: "AppWindow",
  }),
  // SelectionIndicator — ADR-256 Phase 5e: the selected item's mark (RAC SelectionIndicator — the
  //   Tab's bar). The Tab template makes it. palette 비노출.
  primitiveEntry("SelectionIndicator", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "selection indicator",
    icon: "AppWindow",
    placeable: false,
  }),
  primitiveEntry("TabList", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "tab list",
    icon: "AppWindow",
  }),
  primitiveEntry("TagGroup", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "tag group",
    icon: "Tag",
  }),
  // TagList — catalog cutover (ADR-912 collection sub-part, 2026-06-15, TabList 동형): TagGroup
  //   projection 의 chip 컨테이너 shell. 기존 TagList.spec(render.shapes:()=>[] shell +
  //   skipCSSGeneration:true + containerStyles flex/row/wrap)이 Skia 진입 게이트(buildSpecNodeData
  //   `if(!spec) return null`)를 통과시키는 유일 근거였다. catalog 등록으로 rule(transparent box shell)
  //   + buildCatalogShapes generic 으로 이전 — chip 시각은 이미 cutover 된 Tag(appendTagRowProjection
  //   → Tag SceneNode)가 단독 담당, TagList 자체는 시각 없음(escape 불요). DOM 은 부모 TagGroup
  //   self-compose(.tag-list-wrapper 수동 CSS) → DOM 변화 0. palette 비노출(PALETTE_ORDER 비포함
  //   sub-part — TabList/GridListItem 동형).
  primitiveEntry("TagList", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "tag list",
    icon: "Tag",
  }),
  // Tag — catalog cutover (ADR-912 영역 B (A), 2026-06-12): TagGroup chip 본체. 기존
  //   Tag.spec.render.shapes(bg roundRect + border + text + allowsRemoving 시 X line×2)가 Skia
  //   유일 source 였다. catalog 등록으로 rule(COMPONENT_RULES_TABLE.Tag: variants default/selected +
  //   sizes.{fontSize/lineHeight/borderRadius/height/paddingX}) + buildCatalogShapes generic(box+text)
  //   로 이전. **remove X 는 line×2 직접 그리기 폐기 → SelectIcon(iconName="x") 자식 노드**
  //   (appendTagRowProjection 이 allowsRemoving 시 chip 에 전개 — SearchField clear X 동형, X 는 이미
  //   catalog cutover 된 SelectIcon icon_font glyph). DOM 은 부모 TagGroup self-compose(renderTagGroup
  //   useCollectionData) → DOM 변화 0, Skia 시각 대칭(특히 X 가 line→Lucide glyph 로 DOM Button slot=remove 정합).
  primitiveEntry("Tag", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "tag",
    icon: "Tag",
  }),
  // GridList — Skia generic 발효 (skiaLegacy 제거, ADR-912 단계 4 C1 2026-06-03): data card 는
  //   GridListItem row projection(canvasSceneNode appendGridListRowProjection → GridListItem.spec
  //   render.shapes)이 각 카드를 독립 Skia 노드로 그림. GridList.render.shapes 는 container shell only
  //   (ADR-146 ListBox 동형). C2(rule transparent 정합) + C3(SYNTHETIC text 차단). Table 2D 보류.
  primitiveEntry("GridList", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "grid list",
    icon: "Grid",
  }),
  // ADR-912 collection sub-part cutover (2026-06-14): GridListItem catalog cutover.
  //   GridList projection(appendGridListRowProjection → GridListItem SceneNode)의 카드 self-render
  //   가 spec.render.shapes(카드 box layer-1 + border + label fw600 + description neutral-subdued)
  //   였다 → rule + gridlist_card skiaPrimitive(replace — 2-line top-aligned 카드, Avatar 선례 동형)
  //   으로 이전. label/description 분기는 projection 이 children/description 보편 주입(ADR-142 §3).
  //   canonical 문서에 element 없음(projection 전용) → DOM 변화 0, Skia 대칭(spec 의존 끊기 =
  //   step 4 삭제 안전) 한정.
  primitiveEntry("GridListItem", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "grid list item",
    icon: "Grid",
  }),
  // Breadcrumbs — Skia generic 발효 (ADR-912 영역 B (A) 2026-06-08): crumb 은 items SSOT
  //   (StoredBreadcrumbItem) → appendBreadcrumbRowProjection 이 Breadcrumbs.props.items 를 직접
  //   읽어 crumb projection 노드 전개(중간 컨테이너 없음 — Tag/Tab 2단과 다른 1단 직접). crumb 시각은
  //   generic box+text 아니라 Breadcrumb.spec.render.shapes 유지(separator/isLast 강조 로직 보존).
  //   DOM 은 delegating renderBreadcrumbs(useResolvedCollectionItems). container shell only(GridList 동형).
  primitiveEntry("Breadcrumbs", "collections", FAMILY_4_CUTOVER, {
    category: "layout",
    label: "breadcrumbs",
    icon: "ChevronRight",
  }),
  // ADR-912 projection 3 cutover (2026-06-15): Breadcrumb projection sub-part. Breadcrumbs projection
  //   (appendBreadcrumbRowProjection → Breadcrumb SceneNode)의 crumb self-render 가
  //   spec.render.shapes(라벨 text isLast→accent fw600 + 비-마지막 separator › text)였다 →
  //   rule + breadcrumb_crumb(replace, label+separator 위치 누적) escape 로 이전. canonical 문서에
  //   element 없음(Breadcrumbs.props.items 직접 → projection 전용 SceneNode) → DOM 변화 0, Skia 대칭
  //   한정. palette 비노출(PALETTE_ORDER 미포함, projection 데이터).
  primitiveEntry("Breadcrumb", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "breadcrumb",
    icon: "ChevronRight",
  }),
  // ADR-323 Phase 2: Timeline — the list is placed (a collection — authored items or one per data
  //   row); its items live in it only (instances of the TimelineItem origin — `timelineOrigins.ts`).
  primitiveEntry("EventCalendar", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "event calendar",
    icon: "CalendarDays",
  }),
  // ADR-334: Gantt — a type whose origin holds a Toolbar and a Table (`ganttOrigins.ts`).
  primitiveEntry("Gantt", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "Gantt",
    icon: "ChartNoAxesGantt",
    creationVariants: [
      {
        paletteId: "Gantt",
        label: "Gantt",
        icon: "ChartNoAxesGantt",
        searchLabels: ["간트", "공정"],
        initialProps: {},
      },
    ],
  }),
  primitiveEntry("EventCalendarView", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "calendar view",
    icon: "CalendarDays",
  }),
  primitiveEntry("EventCalendarEvent", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "calendar event",
    icon: "CalendarDays",
  }),
  primitiveEntry("Timeline", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "timeline",
    icon: "GitCommitVertical",
  }),
  primitiveEntry("TimelineItem", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "timeline item",
    icon: "CircleDot",
  }),
  // ADR-321: Spectrum StepList — the list is placed (layout, beside Tabs · Breadcrumbs); its Steps
  //   live in it only (instances of the Step origin — `stepListOrigins.ts`).
  primitiveEntry("StepList", "collections", FAMILY_4_CUTOVER, {
    category: "layout",
    label: "step list",
    icon: "ListIcon",
  }),
  primitiveEntry("Step", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "step",
    icon: "CircleDot",
  }),
  // ADR-321 Phase 3 (결정 2): a StepList with its steps' content panels (`stepListOrigins.ts`).
  primitiveEntry("Stepper", "collections", FAMILY_4_CUTOVER, {
    category: "layout",
    label: "stepper",
    icon: "ListIcon",
  }),
  // Menu — Skia generic 발효 (skiaLegacy 제거, ADR-912 단계 4 2026-06-04): Menu 는 캔버스에서
  //   trigger Button 과 동일한 시각 요소(RAC 표준 MenuTrigger>Button+Popover>Menu — 초기 화면에
  //   보이는 것은 trigger Button, 메뉴 리스트는 Popover 안에 숨김). Skia 정적 캔버스는 popover 를
  //   열지 않으므로 trigger 버튼만 그리면 Preview 초기와 일치. 직전 "popup↔trigger 본질 모순"
  //   framing 은 popup 드롭다운(.react-aria-Menu, Popover 전용 CSS)을 Menu 요소의 초기 시각으로
  //   오인한 것(정정 2026-06-04). Menu 는 SYNTHETIC 아님(factory children:[], items SSOT) →
  //   buildCatalogShapes 가 text "Menu" 그림(C3 차단 미적용, Button 동형). rule fill base
  //   `{color.neutral}` == Button `{color.neutral}`. legacy render.shapes(bg+border+text"Menu")와
  //   parity, 유일 차이 text align(legacy left → catalog center)는 Button center 정합(정렬 정정).
  // 2026-10-21: Navigation 묶음 (Nav · Breadcrumbs · Pagination 옆, layout) — trigger 가 Button 일 뿐.
  primitiveEntry("Menu", "collections", FAMILY_4_CUTOVER, {
    category: "layout",
    label: "menu",
    icon: "Menu",
  }),
  // ADR-256 후속 4: RAC MenuTrigger — a Button and its Popover's Menu (the Menu origin's root, as
  //   the DialogTrigger is the Popover origin's). Not placed on its own.
  primitiveEntry("MenuTrigger", "collections", FAMILY_4_CUTOVER, {
    category: "buttons",
    label: "menu trigger",
    icon: "Menu",
    placeable: false,
  }),
  // SubmenuTrigger — ADR-256 Phase 5g: a menu item that opens a submenu (RAC SubmenuTrigger >
  //   MenuItem + Popover > Menu). Put into a Menu through its insert list, not the palette.
  primitiveEntry("SubmenuTrigger", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "submenu trigger",
    icon: "ChevronRight",
    placeable: false,
  }),
  // UnavailableMenuItemTrigger — S2 체크리스트 §9.3: an unavailable menu item opening a help popover
  //   (S2 UnavailableMenuItemTrigger > MenuItem + ContextualHelpPopover). Put into a Menu through its
  //   insert list, not the palette.
  // ADR-320: the filter bar over the lists it filters — placed (collections, beside the lists); its
  //   chips live in it only (instances of the FilterChip origin — `filterBarOrigins.ts`).
  primitiveEntry("FilterBar", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "filter bar",
    icon: "Funnel",
  }),
  primitiveEntry("FilterChip", "collections", FAMILY_4_CUTOVER, {
    category: "collections",
    label: "filter chip",
    icon: "Funnel",
  }),
  primitiveEntry(
    "UnavailableMenuItemTrigger",
    "collections",
    FAMILY_4_CUTOVER,
    {
      category: "collections",
      label: "unavailable menu item",
      icon: "Info",
      placeable: false,
    },
  ),
];

/**
 * ADR-142 family ⑤(Tree·Table) cutover 상태. Tree/Table 2개.
 *
 * **Tree — Skia generic 발효 (skiaLegacy 제거, 2026-06-01 G2(a))**: Tree render.shapes 는 이미
 * shell(bg `{color.base}` + border) 만 그리고(ADR 2026-05-18 더미 트리 제거), TreeItem 은 factory
 * 가 canonical 자식 element 로 생성(`createTreeDefinition`) → 각 TreeItem 이 독립 Skia 노드로
 * 행을 렌더한다. 즉 재귀 collection 이 아니라 child element 자동 순회 구조. buildCatalogShapes 가
 * variant 휴지 칠 (조건 트리 `paint` 의 default — ADR-297) + border 로 동일 shell 을 그리고,
 * Tree factory props 에 label/text 없음 → text 미렌더로 legacy parity. items 소실 위험 0.
 *
 * **Table — Skia generic 발효 (skiaLegacy 제거, ADR-912 단계 4 C1 2026-06-03)**: render.shapes
 * 가 그리던 props.rows/columns 2D grid(header/row/cell)는 Table projected tree
 * (canvasSceneNode appendTableRowProjection → TableRow/TableCell.spec.render.shapes)로 이전.
 * 컨테이너 shell 은 buildCatalogShapes(rule fill {color.base} + border {color.border})가 렌더.
 * 사용자 결정 "행 단위 셀 노드"(RowsGroup→Row[i]→Cell[i][j]) — cell 단위 hit-test + window 가상화.
 * (옛 둘째 표 type 은 inventory §2-1 primitive 49 에 없었다 — ADR-277 에서 Table 로 통합.)
 */
const FAMILY_5_CUTOVER: CutoverState = "catalog";

const FAMILY_5_ENTRIES: ComponentCatalogEntry[] = [
  primitiveEntry("Tree", "tree-table", FAMILY_5_CUTOVER, {
    category: "collections",
    label: "tree",
    icon: "ListTree",
  }),
  // ADR-912 R1 후속 (2026-06-12): TreeItem catalog cutover. spec.render.shapes(chevron +
  //   label, depth 무시 하드코딩 paddingX) → rule(leadingIcon chevron + indentPerLevel) +
  //   buildCatalogShapes generic + leading_icon append + depth indent(_treeLevel ×
  //   indentPerLevel). DisclosureHeader (B+icon) 동형 + depth 확장. DOM 은 부모 Tree 가
  //   RAC `<TreeItem>` self-compose(--tree-item-level 자동) → DOM 변화 0, Skia 들여쓰기 대칭 복원.
  primitiveEntry("TreeItem", "tree-table", FAMILY_5_CUTOVER, {
    category: "collections",
    label: "tree item",
    icon: "ListTree",
  }),
  // Group — ADR-256 Phase 6a: RAC Group (Decision 8). Not on the palette — the palette's layout
  //   group is a frame (ADR-130); templates put it where the reference does.
  primitiveEntry("Group", "primitives", FAMILY_1_CUTOVER, {
    category: "layout",
    label: "group",
    icon: "Group",
    placeable: false,
  }),
  // TreeItemContent — ADR-256 Phase 5h: a TreeItem's row content (RAC TreeItemContent — the
  //   reference's chevron Button · text inside, nested items after it). palette 비노출.
  primitiveEntry("TreeItemContent", "tree-table", FAMILY_5_CUTOVER, {
    category: "collections",
    label: "tree item content",
    icon: "ListTree",
    placeable: false,
  }),
  // ADR-912 단계 4 C1 (2026-06-03): Table Skia generic 발효 (skiaLegacy 제거). 2D grid
  //   (header/row/cell)는 Table projected tree(appendTableRowProjection → TableRow/TableCell.
  //   spec.render.shapes)가 렌더, 컨테이너 shell 은 buildCatalogShapes(rule fill {color.base} +
  //   border {color.border}). 사용자 결정 "행 단위 셀 노드" (RowsGroup→Row[i]→Cell[i][j]).
  // ADR-300: S2 SideNav family on RAC NavigationTree — the panel and the nav are placeable (Phase 4,
  //   user decision 3 (b): both, the layout group after Nav), their parts are put in by their owners'
  //   templates.
  primitiveEntry("SideNavPanel", "tree-table", FAMILY_5_CUTOVER, {
    category: "layout",
    label: "side nav panel",
    icon: "PanelLeft",
  }),
  primitiveEntry("SideNav", "tree-table", FAMILY_5_CUTOVER, {
    category: "layout",
    label: "side nav",
    icon: "ListTree",
  }),
  ...(
    [
      ["SideNavItem", "side nav item"],
      ["SideNavItemContent", "side nav item content"],
      ["SideNavItemLink", "side nav item link"],
      ["SideNavSection", "side nav section"],
      ["SideNavHeader", "side nav header"],
    ] as const
  ).map(([type, label]) =>
    primitiveEntry(type, "tree-table", FAMILY_5_CUTOVER, {
      category: "layout",
      label,
      icon: "ListTree",
      placeable: false,
    }),
  ),
  primitiveEntry("Table", "tree-table", FAMILY_5_CUTOVER, {
    category: "collections",
    label: "table",
    icon: "TableProperties",
    creationVariants: [
      {
        paletteId: "Table",
        label: "table",
        icon: "TableProperties",
        searchLabels: [],
        initialProps: {},
      },
    ],
  }),
];

/**
 * ADR-142 family ⑥(overlays) cutover 상태. Dialog/Modal/Popover/Tooltip/DropZone 5개.
 * **전부 Skia generic 발효 완료 (skiaLegacy 0건)**: Dialog/Modal/Popover/Tooltip 는
 * buildCatalogShapes(box+text) + skiaPrimitive(backdrop/shadow/arrow 합성), DropZone 는 box.
 * Tooltip 은 ADR-912 단계 5 (1b) 에서 마지막 발효(bg+text generic — 화살표는 ADR-256 Phase 8a 부터 OverlayArrow 노드).
 * Toast 는 ADR-912 R7 G1-c (2026-06-15) 에서 box-shell catalog cutover — 아래 FAMILY_6_ENTRIES
 * 에 등록. (구 주석 "placeable 노드 아님 → catalog 제외" 는 stale: RAC Toast 는 imperative API 지만
 * factory createToastDefinition + dedicated renderToast 가 등록되어 element 로 배치되면 TAG_SPEC_MAP
 * 경유 Skia 렌더 → spec.ts 가 Skia 시각 source 로 살아있었다. palette 미노출이라도 cutover 가치 =
 * spec 의존 끊기, ProgressBarTrack/MeterTrack "palette 미노출 — catalog 등록은 Skia generic 한정" 동형.)
 */
const FAMILY_6_CUTOVER: CutoverState = "catalog";

const FAMILY_6_ENTRIES: ComponentCatalogEntry[] = [
  primitiveEntry("Sheet", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "sheet",
    icon: "PanelBottom",
  }),
  primitiveEntry("SheetTrigger", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "sheettrigger",
    icon: "PanelBottom",
    placeable: false,
  }),
  primitiveEntry("SheetOverlay", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "sheetoverlay",
    icon: "PanelBottom",
    placeable: false,
  }),
  primitiveEntry("SheetBackdrop", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "sheetbackdrop",
    icon: "PanelBottom",
    placeable: false,
  }),
  primitiveEntry("SheetContent", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "sheetcontent",
    icon: "PanelBottom",
    placeable: false,
  }),

  primitiveEntry("PreviewTrigger", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "preview trigger",
    icon: "Eye",
  }),
  primitiveEntry("DialogTrigger", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "dialog trigger",
    icon: "AppWindowMac",
    placeable: false,
  }),
  // Dialog 본문은 일반 컨테이너다. 열림 동작은 DialogTrigger 조합이 담당한다.
  primitiveEntry("Dialog", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "dialog",
    icon: "AppWindowMac",
  }),
  // Modal — Skia generic 발효 (skiaLegacy 제거, ADR-142 Inc3 2026-06-01): render.shapes=[],
  //   buildCatalogShapes 가 variant fill transparent shell(무해) → legacy [] 와 시각 동일.
  //   backdrop 은 ModalOverlay 별도 담당 → skiaPrimitive 불필요.
  primitiveEntry("Modal", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "modal",
    icon: "InspectionPanel",
  }),
  // Popover — Skia generic 전환 (skiaLegacy 제거, ADR-142 Inc3 2026-06-01): bg/border 는
  //   buildCatalogShapes(variant fill {color.layer-2}). 화살표는 자식 OverlayArrow 노드 (ADR-256
  //   Phase 8a — 옛 popover_arrow primitive 는 뗐다).
  //   ADR-166 Phase 4 (2026-07-25): popover_shadow 은퇴 — 그림자는 containerStyles.boxShadow
  //   (`{shadow.md}`) 를 Skia 가 theme-aware 로 소비하는 단일 채널.
  primitiveEntry("Popover", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "popover",
    icon: "AppWindowMac",
  }),
  // ADR-259 Phase 3: S2 ContextualHelp — a quiet help Button and its Popover (RAC DialogTrigger).
  //   Placed on its own (S2 puts it beside a heading too — 사용자 결정 2) or in a field's label row.
  primitiveEntry("ContextualHelp", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "contextual help",
    icon: "CircleHelp",
  }),
  // Tooltip — Skia generic 발효 (skiaLegacy 제거, ADR-912 단계 5 (1b) 2026-06-04): bg(roundRect)
  //   + text 는 buildCatalogShapes(variant fill {color.neutral-subtle}, text {color.neutral} —
  //   rule table 과 spec 일치), 화살표는 자식 OverlayArrow 노드 (ADR-256 Phase 8a). Tooltip 은
  //   SYNTHETIC 아님(text content 가 본문) → buildCatalogShapes 가 text 자연 렌더(Menu 동형).
  primitiveEntry("Tooltip", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "tooltip",
    icon: "MessageSquare",
  }),
  // ADR-256 Phase 8a: RAC OverlayArrow — a Popover's · Tooltip's arrow (palette 미노출 — the author
  //   adds or removes it in the overlay).
  primitiveEntry("OverlayArrow", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "overlay arrow",
    icon: "Triangle",
  }),
  // ADR-255: RAC TooltipTrigger — a trigger and its Tooltip (the Tooltip origin's root, as the
  //   DialogTrigger is the Dialog · Popover origins'). Not placed on its own.
  primitiveEntry("TooltipTrigger", "overlays", FAMILY_6_CUTOVER, {
    category: "overlays",
    label: "tooltip trigger",
    icon: "MessageSquare",
    placeable: false,
  }),
  primitiveEntry("DropZone", "overlays", FAMILY_6_CUTOVER, {
    category: "forms",
    label: "drop zone",
    icon: "Upload",
  }),
  // Toast — ADR-912 R7 G1-c 순수 box-shell catalog cutover (2026-06-15): factory(createToastDefinition)가
  //   Heading + Description 자식 자동 생성 → 런타임 항상 _hasChildren=true → 컨테이너 box(bg+border)만
  //   live(standalone 메시지 text dead). AvatarGroup/CardView/Pagination box-shell 동형. 구 spec
  //   좌측 accent bar(rect 3px)는 RAC 공식 Toast(react-aria.adobe.com/Toast — accent bar 없음) 미준수
  //   변형이라 제거(사용자 결정 2026-06-15) → skiaPrimitive 없는 순수 box shell. DOM=dedicated
  //   renderToast(<div role="alert">) + 자식. palette 미노출(imperative 알림 — paletteItems 비포함)이나
  //   TAG_SPEC_MAP 등록 type 이라 catalog cutover 로 spec 의존 끊기(step 4 삭제 안전).
  // 295 후속 C9 (2026-10-31, 사용자 「Toast 컴포넌트가 컴포넌트 패널에 없다」): 팔레트 Content 의 InlineAlert
  //   뒤 — S2 Toast 한 장 (원본 `component-toast`, `PALETTE_REUSABLE_ORIGIN_TYPES`). 앱이 띄우는 토스트는
  //   여전히 규칙 Do 「toast」 (S2 `ToastQueue`) 다.
  primitiveEntry("Toast", "overlays", FAMILY_6_CUTOVER, {
    category: "content",
    label: "toast",
    icon: "Bell",
  }),
];

/**
 * ADR-142 family ⑦(date) cutover 상태. date 4개(Calendar/RangeCalendar/DatePicker/
 * DateRangePicker). **Skia generic 발효 완료 (skiaLegacy 제거, ADR-912 단계 5 (1b) 2026-06-04)**:
 * 날짜 grid(6주×7일 cell)는 `calendar_grid` skiaPrimitive(replace, Calendar/RangeCalendar 공유),
 * trigger field(input box + display text + calendar icon)는 `datefield_trigger` skiaPrimitive
 * (replace, DatePicker/DateRangePicker 공유)로 이전 — spec.render.shapes → escape hatch. DOM 은
 * RAC 가 grid/field 자동 합성. nested 시 child CalendarGrid(non-catalog) 가 grid 담당, parent 는
 * shell/transparent. Popover 는 클릭 시 열리는 portal(정적 캔버스 미표시) → 정적 노드 무관.
 *
 * **Color 조작기 (ADR-258, 2026-10-12)**: ColorArea · ColorSlider · ColorWheel 은 RAC 레퍼런스 구조의
 * 노드 트리다 — `ColorArea > ColorThumb` · `ColorSlider > Label + SliderOutput + SliderTrack > ColorThumb`
 * · `ColorWheel > ColorWheelTrack + ColorThumb` (원본 template). 그라데이션 · thumb 위치 · 표시색은 문서
 * 값의 함수 (`runtime/colorControlGradient.ts`) 하나를 Canvas primitive (`color_area_fill` ·
 * `color_slider_track` · `color_wheel_track` · `color_thumb`) 와 RAC (Preview) 가 같이 따른다.
 * ColorSwatch 는 자기 색 상자. ColorPicker/ColorSwatchPicker(container)는 자식 노드를 그리는 shell.
 */
const FAMILY_7_CUTOVER: CutoverState = "catalog";

const FAMILY_7_ENTRIES: ComponentCatalogEntry[] = [
  // Calendar/RangeCalendar — calendar_grid skiaPrimitive(replace), binding 이 키 지정.
  primitiveEntry("Calendar", "date-color", FAMILY_7_CUTOVER, {
    category: "dateTime",
    label: "calendar",
    icon: "Calendar",
  }),
  primitiveEntry("RangeCalendar", "date-color", FAMILY_7_CUTOVER, {
    category: "dateTime",
    label: "range calendar",
    icon: "CalendarDays",
  }),
  // DatePicker/DateRangePicker — datefield_trigger skiaPrimitive(replace), binding 이 키 지정.
  primitiveEntry("DatePicker", "date-color", FAMILY_7_CUTOVER, {
    category: "dateTime",
    label: "date picker",
    icon: "CalendarCheck",
  }),
  primitiveEntry("DateRangePicker", "date-color", FAMILY_7_CUTOVER, {
    category: "dateTime",
    label: "date range picker",
    icon: "CalendarDays",
  }),
  // ADR-295 후속 C3 (2026-10-31, 사용자 「컴포넌트 패널에 없다」): ColorSwatch · ColorSwatchPicker 는 S2
  //   컴포넌트 (`ColorSwatch.tsx` · `ColorSwatchPicker.tsx`) — Forms 의 Color 조작기 뒤에 꺼낸다.
  primitiveEntry("ColorSwatch", "date-color", FAMILY_7_CUTOVER, {
    category: "forms",
    label: "color swatch",
    icon: "Palette",
  }),
  // ADR-258 Phase 3 (사용자 결정 3 「forms 의 ColorField 뒤」): the palette shows the three controls
  //   in Forms — each its own glyph (ColorField already has Palette).
  primitiveEntry("ColorArea", "date-color", FAMILY_7_CUTOVER, {
    category: "forms",
    label: "color area",
    icon: "Blend",
  }),
  primitiveEntry("ColorWheel", "date-color", FAMILY_7_CUTOVER, {
    category: "forms",
    label: "color wheel",
    icon: "Disc3",
  }),
  primitiveEntry("ColorSlider", "date-color", FAMILY_7_CUTOVER, {
    category: "forms",
    label: "color slider",
    icon: "Rainbow",
  }),
  // ADR-258 Phase 2: the handle of a ColorArea · ColorSlider · ColorWheel (RAC ColorThumb) and the
  //   wheel's ring (RAC ColorWheelTrack) — their origin templates make them. palette 비노출.
  primitiveEntry("ColorThumb", "date-color", FAMILY_7_CUTOVER, {
    category: "color",
    label: "color thumb",
    icon: "Circle",
    placeable: false,
  }),
  primitiveEntry("ColorWheelTrack", "date-color", FAMILY_7_CUTOVER, {
    category: "color",
    label: "color wheel track",
    icon: "Circle",
    placeable: false,
  }),
  // ADR-912 Color container cutover (2026-06-17): factory children(ColorArea/ColorSlider/ColorField)
  //   가 visible UI 를 소유하므로 parent 는 shell-only div container. DOM 은 rendererMap/fallback,
  //   Skia 는 componentRulesTable.ColorPicker generic shell.
  primitiveEntry("ColorPicker", "date-color", FAMILY_7_CUTOVER, {
    category: "color",
    label: "color picker",
    icon: "Palette",
    placeable: false,
  }),
  // ADR-912 Color container cutover (2026-06-17): factory children(ColorSwatch[]) 를 rendererMap 이
  //   RAC ColorSwatchPickerItem 으로 합성. Skia 는 parent shell + child ColorSwatch 독립 렌더.
  primitiveEntry("ColorSwatchPicker", "date-color", FAMILY_7_CUTOVER, {
    category: "forms",
    label: "color swatch picker",
    icon: "LayoutGrid",
  }),
  // ColorSwatchPickerItem — ADR-256 Phase 5b: the picker's item (RAC ColorSwatchPickerItem — a
  //   ColorSwatch inside). The picker template makes it. palette 비노출.
  primitiveEntry("ColorSwatchPickerItem", "date-color", FAMILY_7_CUTOVER, {
    category: "color",
    label: "color swatch picker item",
    icon: "Palette",
    placeable: false,
  }),
];

/**
 * ADR-142 family ⑧(composition-native) native entry 헬퍼. frame/Slot 은 RAC
 * primitive 도 reusable 문서도 아닌 canonical 일급 노드 → binding/reusableId/cutover 없음.
 */
function nativeEntry(
  type: string,
  panel: {
    category: string;
    label: string;
    icon: string;
    layoutOnly?: boolean;
  },
): Extract<ComponentCatalogEntry, { kind: "native" }> {
  return {
    kind: "native",
    type,
    family: "composition-native",
    panel: { ...panel, placeable: true },
  };
}

/**
 * ADR-142 family ⑧(composition-native). frame/Slot. **metadata-only 등록**
 * (사용자 결정 2026-05-31) — cutover 게이트 미포함, 렌더는 기존 canonical-native 유지
 * (frame→div generic / Slot renderer). catalog 등록은 팔레트/factory metadata SSOT 통합 목적.
 * (MaskedFrame 은 ADR-912 step 4 dead orphan 폐기 — factory 0건, 2026-06-16)
 */
const FAMILY_8_ENTRIES: ComponentCatalogEntry[] = [
  nativeEntry("frame", {
    category: "layout",
    label: "frame",
    icon: "GroupIcon",
  }),
  nativeEntry("Slot", {
    category: "layout",
    label: "slot",
    icon: "Layers",
    layoutOnly: true,
  }),
];

/**
 * 컴포넌트 카탈로그 — 등록 SSOT. family cutover 진행 시 family 별 entry 가 누적된다.
 * 현재 family ①~⑧ 등록 — ⑦ date-color 에 Color 계열 (ColorSwatch · Color 조작기 3종과 그 부품 —
 * ADR-258) 과 ColorPicker/ColorSwatchPicker(container, 2026-06-17 shell-only).
 * ⑧ native(frame/Slot)는 metadata-only(cutover 게이트 미포함, canonical-native 렌더 유지).
 *   (MaskedFrame 은 2026-06-16 dead orphan 폐기)
 */
/**
 * ADR-148 Phase 1 — 전면 reusable entry ("1 컴포넌트 = 1 등록"의 reusable 축 완성).
 * `REUSABLE_COMPOSITE_ORIGINS`(builder 별도 레지스트리)를 catalog 파생으로 대체하는 SSOT.
 * reusableId 리터럴은 builder origin seed 모듈(`{toolbar,form}TemplateOrigins.ts`)의
 * `TOOLBAR_ORIGIN_ID`/`FORM_ORIGIN_ID` 와 동일 — parity 는 builder
 * `componentRegistrationContract.test.ts` 불변식이 강제한다 (shared → builder import 불가).
 */
const REUSABLE_ENTRIES: ComponentCatalogEntry[] = [
  reusableEntry("Menubar", "primitives", "component-menubar", {
    category: "buttons",
    label: "menubar",
    icon: "Settings",
  }),
  reusableEntry("Command", "overlays", "component-command", {
    category: "overlays",
    label: "command",
    icon: "Search",
  }),
  reusableEntry("ColorPicker", "date-color", "component-colorpicker--shared", {
    category: "forms",
    label: "color picker",
    icon: "Palette",
  }),
  reusableEntry("NavigationMenu", "primitives", "component-navigation-menu", {
    category: "layout",
    label: "navigation menu",
    icon: "Menu",
  }),
  reusableEntry("Toolbar", "primitives", "component-toolbar", {
    category: "buttons",
    label: "toolbar",
    icon: "Settings",
  }),
  reusableEntry("Form", "fields", "component-form", {
    category: "forms",
    label: "form",
    icon: "GroupIcon",
  }),
  // (ADR-148 Phase 2 의 IconButton reusable 은 ADR-276 에서 Button 에 통합 — 팔레트 Button origin
  // 이 그 template (`Button > Icon{icon} + Text{label}`) 이다. S2 에 IconButton 은 없다.)
  // ADR-148 Phase 3 — factory-대체군 2종 (재판정 적격: DOM 자식 재귀 + Skia box shell +
  // 전용 escape/어댑터 없음). Toast 는 그때 생성 진입점 0 이라 보류했고 295 후속 C9 (2026-10-31) 에
  // 팔레트 원본 (`PALETTE_REUSABLE_ORIGIN_TYPES`) 이 됐다. IllustratedMessage 는 escape+어댑터 flat
  // self-compose 로 부적격 (breakdown §3).
  reusableEntry("InlineAlert", "primitives", "component-inline-alert", {
    category: "content",
    label: "inline alert",
    icon: "AlertTriangle",
  }),
  // 2026-10-09 (사용자 「IllustratedMessage 제목 · 설명 노드 전환」): the S2 node tree
  //   `IllustratedMessage > Illustration + Heading + Description` (origin `{title}` · `{description}`).
  reusableEntry(
    "IllustratedMessage",
    "primitives",
    "component-illustratedmessage",
    {
      category: "content",
      label: "illustrated message",
      icon: "ImageIcon",
    },
  ),
  reusableEntry("Card", "primitives", "component-card", {
    category: "layout",
    label: "card",
    icon: "AppWindowMac",
  }),
  // S2 체크리스트 §9.3 (6-7, 2026-11-24): S2 AssetCard · UserCard · ProductCard and a Card with S2's
  //   CollectionCardPreview — Card presets (`Card.tsx` — each a Card with its density and its
  //   images' · avatar's · thumbnail's look). No type of their own: the root is a Card.
  reusableEntry("AssetCard", "primitives", "component-assetcard", {
    category: "layout",
    label: "asset card",
    icon: "FileImage",
  }),
  reusableEntry("UserCard", "primitives", "component-usercard", {
    category: "layout",
    label: "user card",
    icon: "SquareUser",
  }),
  reusableEntry("ProductCard", "primitives", "component-productcard", {
    category: "layout",
    label: "product card",
    icon: "ShoppingBag",
  }),
  reusableEntry("CollectionCard", "primitives", "component-collectioncard", {
    category: "layout",
    label: "collection card",
    icon: "Images",
  }),
  // S2 체크리스트 §9.3 (2026-11-23): S2 ActionMenu — an icon-only ActionButton (More) and its
  //   Menu, `MenuTrigger > ActionButton + Popover > Menu` (S2 `ActionMenu.tsx`). No type of its own
  //   (S2's is that composition): the origin `component-actionmenu`.
  reusableEntry("ActionMenu", "collections", "component-actionmenu", {
    category: "buttons",
    label: "action menu",
    icon: "Ellipsis",
  }),
  // S2 체크리스트 §9.3 (사용자 결정 2026-11-23 「노드 + 2 필드」): S2 AlertDialog — a Dialog with
  //   `role="alertdialog"`, its title · glyph · buttons from S2's props (`bindingMaps` · `presentWith`,
  //   contract 77). No type of its own: the origin `component-alertdialog`.
  reusableEntry("AlertDialog", "overlays", "component-alertdialog", {
    category: "overlays",
    label: "alert dialog",
    icon: "MessageSquareWarning",
  }),
  // S2 체크리스트 §9.3 (2026-11-23): S2 CustomDialog (a Dialog with a custom layout — `size` the
  //   Modal's, `padding`) and FullscreenDialog (`variant` = the Modal's fullscreen size). No type of
  //   their own: the origins `component-customdialog` · `component-fullscreendialog`.
  reusableEntry("CustomDialog", "overlays", "component-customdialog", {
    category: "overlays",
    label: "custom dialog",
    icon: "AppWindow",
  }),
  reusableEntry("FullscreenDialog", "overlays", "component-fullscreendialog", {
    category: "overlays",
    label: "fullscreen dialog",
    icon: "Fullscreen",
  }),
];

/**
 * ADR-228 (2026-09-21) — 팔레트의 RAC 컴포넌트 전 항목을 reusable origin 으로.
 *
 * 사용자 결정 ② "origin 범위 = RAC 컴포넌트만": `PALETTE_ORDER` 66 − 내용/레이아웃 primitive 8
 * (Text · Icon · Separator · Skeleton · Image · frame · Section · Slot — Section 은 2026-11-24 삭제) − IllustratedMessage
 * (Skeleton 은 ADR-314 결정 2 로 2026-11-18 origin 을 받았다 — 표본 내용을 감싼 래퍼)
 * (148 Phase 3 부적격) = 56 = 아래 52 + 위 손 seed 4 (Toolbar · Form · InlineAlert · Card — IconButton 은 ADR-276 에서 Button 에 통합).
 * builder `adr228Inventory.test.ts` 가 이 목록 ↔ PALETTE_ORDER − 제외 9 − 기존 5 의 일치를 강제한다.
 *
 * 등록은 **type 목록 하나** — 동명 primitive entry 의 panel 메타 (category · label · icon ·
 * creationVariants · layoutOnly) 를 그대로 reusable entry 로 파생하고, primitive 는
 * `placeable:false` 로 공존한다 (placeable 단일성 HC#3, Toolbar/Form 과 같은 모양). origin
 * 문서 seed 는 builder `catalogOrigins.ts` 가 factory 기본값·definition 에서 파생한다 —
 * 손 seed 모듈 0 (ADR-228 Decision 2). reusableId = `component-<type lowercase>` (R③) 로
 * ListBox/GridList 는 기존 template origin id (`component-listbox` / `component-gridlist`) 와
 * 자연히 일치해 그 origin 을 그대로 재사용한다.
 */
export const PALETTE_REUSABLE_ORIGIN_TYPES: readonly string[] = [
  "ActionBar",
  // ADR-320: the filter bar — its chips' frame and three buttons (`filterBarOrigins.ts`).
  "FilterBar",
  "SelectBoxGroup",
  // content
  "Badge",
  "ProgressBar",
  "Avatar",
  "AvatarGroup",
  "LabeledValue",
  "StatusLight",
  "ProgressCircle",
  // ADR-314 결정 2 (2026-11-18): S2 Skeleton wraps sample content — Image + title + body Text.
  "Skeleton",
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 ImageCoordinator — a context around Images, as Skeleton.
  "ImageCoordinator",
  // 295 후속 C9 — S2 Toast (InlineAlert 뒤에 놓인다 — `PALETTE_ORDER`).
  "Toast",
  // layout / navigation
  "Tabs",
  "Breadcrumbs",
  // ADR-321: Spectrum StepList — three steps (`stepListOrigins.ts`).
  "StepList",
  // ADR-321 Phase 3: the StepList with a panel per step (`component-stepper`).
  "Stepper",
  "Link",
  "Nav",
  "Pagination",
  "Accordion",
  "Carousel",
  // ADR-318: Resizable 분할창 — Panel · Handle · Panel (`resizableOrigins.ts`).
  "ResizablePanelGroup",
  "Disclosure",
  "CardView",
  // ADR-314 Phase 4: S2 SkeletonCollection — goes into a CardView (a Card template inside).
  "SkeletonCollection",
  // buttons
  "Button",
  "LinkButton",
  "ActionButton",
  "ActionButtonGroup",
  "ToggleButton",
  "ToggleButtonGroup",
  "ButtonGroup",
  "Menu",
  // forms
  "TokenField",
  "TextField",
  "OtpInput",
  "TextArea",
  "NumberField",
  "SearchField",
  "Autocomplete",
  "ColorField",
  // ADR-258 Phase 3 — the Color controls (사용자 결정 3): after ColorField.
  "ColorArea",
  "ColorSlider",
  "ColorWheel",
  "Checkbox",
  "CheckboxGroup",
  "RadioGroup",
  "Select",
  "ComboBox",
  // ADR-322 Phase 1: Cascader — Select's closed field + nested items (`cascaderOrigins.ts`).
  "Cascader",
  "Switch",
  "Slider",
  "RangeSlider",
  "SegmentedControl",
  "Meter",
  "DropZone",
  "FileTrigger",
  "FileUpload",
  "ImageCropper",
  // collections
  "Table",
  "ListBox",
  "GridList",
  "Tree",
  "TagGroup",
  // ADR-323 Phase 2: Timeline — three items, one per status (`timelineOrigins.ts`).
  "Timeline",
  "EventCalendar",
  "Gantt",
  // charts
  "Chart",
  // dateTime
  "Calendar",
  "DatePicker",
  "DateRangePicker",
  "DateField",
  "TimeField",
  "RangeCalendar",
  // overlays
  "Sheet",
  "PreviewTrigger",
  "Dialog",
  "Modal",
  "Popover",
  // ADR-259 Phase 3 (사용자 결정 2): S2 ContextualHelp — the overlay group, after Popover.
  "ContextualHelp",
  "Tooltip",
];

/**
 * ADR-233 — 팔레트 밖 reusable origin. 팔레트 항목이 아니지만 조합 origin 의 자식으로 재사용되는
 * 기본 요소 — RadioGroup 안 Radio 가 `component-radio` 의 instance 가 되어 (ADR-229 조합 자식 규칙)
 * ADR-230 상태 변형 (Selected · Disabled …) 을 받는다. 등록 모양은 `PALETTE_REUSABLE_ORIGIN_TYPES`
 * 와 **같다** (reusable 이 placeable · 동명 primitive 는 placeable:false — ADR-148 R② 단일성).
 * `placeable` 은 삽입 가능 여부 (AI 도구 등) 를 가르고 팔레트 노출 정본은 builder `PALETTE_ORDER`
 * 다 — Radio 는 그 목록에 없어 팔레트 노출 0. `PALETTE_ORDER` 일치 ratchet (`adr228Inventory`) 과
 * 섞이지 않게 목록만 나눈다.
 */
/**
 * ADR-253 — 기본 부품 원본. 팔레트 항목은 아니지만 field 계열 template 의 부품 자리가 이 원본의
 * instance 다: 원본 하나를 고치면 그것을 쓰는 전 컴포넌트가 바뀐다. Components page 는 이 원본을
 * 팔레트 원본 앞에 그린다.
 */
export const BASE_PART_ORIGIN_TYPES: readonly string[] = [
  "SelectBox",
  "Label",
  "Input",
  "DateInput",
  "Description",
  "FieldError",
  // ADR-254 — 컨테이너 (Dialog · Popover · Card · InlineAlert) 의 제목과 AI 가 넣는 Heading 이 이
  //   원본의 instance 다.
  "Heading",
];

/**
 * ADR-253 — 다른 원본의 instance 로 만든 기본 부품 원본 (동명 primitive 없음). FieldButton 은 Button
 * 원본의 instance 에 field 안 버튼의 모양을 얹은 원본이고, ComboBox · DatePicker 의 버튼이 그
 * instance 다. Components page 는 `BASE_PART_ORIGIN_TYPES` 뒤에 같이 그린다.
 */
export const BASE_PART_DERIVED_ORIGINS: readonly {
  name: string;
  reusableId: string;
}[] = [{ name: "FieldButton", reusableId: "component-fieldbutton" }];

export const NESTED_REUSABLE_ORIGIN_TYPES: readonly string[] = [
  "Radio",
  // ADR-320 — a FilterBar's chip origin (`component-filterchip`: field text · comparison · value ·
  //   menu · remove).
  "FilterChip",
  ...BASE_PART_ORIGIN_TYPES,
  // ADR-239 Phase 4 — ColorSwatchPicker (팔레트 밖 — AI · import 로 생성) 와 그 항목 ColorSwatch. 배치 = instance,
  //   swatch 모양은 ColorSwatch origin 하나에서.
  "ColorSwatchPicker",
  "ColorSwatch",
  // ADR-256 Phase 9 — a calendar header's month · year pickers (RAC render props → their Select):
  //   put in by the author from the header's insert list (owners: Calendar · RangeCalendar).
  "CalendarMonthPicker",
  "CalendarYearPicker",
  // ADR-300 — the SideNav family's origins (`component-sidenavpanel` · `-sidenav` · `-sidenavitem`):
  //   a panel's nav and a nav's items are their instances. The panel and the nav are in the palette
  //   (Phase 4, user decision 3 (b) — `PALETTE_ORDER`).
  "SideNavPanel",
  "SideNav",
  "SideNavItem",
  // ADR-321 — a StepList's item origin (`component-step`: its label · description Texts).
  "Step",
  // ADR-326 사용자 결정 2 — a Cascader's item origin (`component-cascaderitem`: its name Text ·
  //   chevron Icon).
  "CascaderItem",
  // ADR-323 Phase 2 — a Timeline's item origin (`component-timelineitem`: its title · date ·
  //   description Texts).
  "TimelineItem",
];

const NESTED_REUSABLE_ORIGIN_TYPE_SET: ReadonlySet<string> = new Set(
  NESTED_REUSABLE_ORIGIN_TYPES,
);

/**
 * 기존 문서의 ref 해소용으로만 남긴 reusable origin — 등록 (catalog entry · origin id) 은 유지하되 신규
 * 삽입 대상이 아니다 (reusable 도 placeable:false). Modal 은 2026-09-23 `922f11583` 에서 팔레트 ·
 * seed 에서 빠졌다. 동명 primitive/reusable 의 "placeable 은 reusable 한쪽" 단일성 규칙의 유일한 예외다.
 */
export const LEGACY_ONLY_REUSABLE_ORIGIN_TYPES: readonly string[] = ["Modal"];

const LEGACY_ONLY_REUSABLE_ORIGIN_TYPE_SET: ReadonlySet<string> = new Set(
  LEGACY_ONLY_REUSABLE_ORIGIN_TYPES,
);

/** ADR-228: type → reusableId 규약 (R③ `component-<kebab>`; 대문자 없는 소문자 접합). */
export function catalogReusableOriginId(type: string): string {
  return `component-${type.toLowerCase()}`;
}

const PALETTE_REUSABLE_ORIGIN_TYPE_SET: ReadonlySet<string> = new Set(
  PALETTE_REUSABLE_ORIGIN_TYPES,
);

const PRIMITIVE_ENTRIES: readonly ComponentCatalogEntry[] = [
  ...FAMILY_1_ENTRIES,
  ...FAMILY_2_ENTRIES,
  ...FAMILY_3_ENTRIES,
  ...FAMILY_4_ENTRIES,
  ...FAMILY_5_ENTRIES,
  ...FAMILY_6_ENTRIES,
  ...FAMILY_7_ENTRIES,
  ...FAMILY_8_ENTRIES,
];

/**
 * ADR-228 catalog 파생 reusable entry — `PALETTE_REUSABLE_ORIGIN_TYPES` 의 동명 primitive
 * panel 메타를 복제한다. 목록의 type 에 primitive entry 가 없으면 등록 결손이므로 즉시 throw
 * (모듈 로드 시점에 드러난다).
 */
const CATALOG_DERIVED_REUSABLE_ENTRIES: ComponentCatalogEntry[] = [
  ...PALETTE_REUSABLE_ORIGIN_TYPES,
  ...NESTED_REUSABLE_ORIGIN_TYPES,
].map((type) => {
  const primitive = PRIMITIVE_ENTRIES.find(
    (entry) => entry.type === type && entry.kind === "primitive",
  );
  if (!primitive) {
    throw new Error(
      `[componentCatalog] ADR-228 PALETTE_REUSABLE_ORIGIN_TYPES "${type}" 의 primitive entry 부재`,
    );
  }
  const { placeable: _placeable, ...panel } = primitive.panel;
  const entry = reusableEntry(
    type,
    primitive.family,
    catalogReusableOriginId(type),
    panel,
  );
  // 기존 문서의 ref 해소용 등록은 유지하되 신규 삽입 대상에서는 제외한다.
  return LEGACY_ONLY_REUSABLE_ORIGIN_TYPE_SET.has(type)
    ? { ...entry, panel: { ...entry.panel, placeable: false } }
    : entry;
});

export const componentCatalog: readonly ComponentCatalogEntry[] = [
  // ADR-228: 동명 reusable 이 palette 정본인 primitive 는 placeable:false (HC#3).
  ...PRIMITIVE_ENTRIES.map((entry) =>
    entry.kind === "primitive" &&
    (PALETTE_REUSABLE_ORIGIN_TYPE_SET.has(entry.type) ||
      NESTED_REUSABLE_ORIGIN_TYPE_SET.has(entry.type))
      ? withPanel(entry, { ...entry.panel, placeable: false })
      : entry,
  ),
  ...REUSABLE_ENTRIES,
  ...CATALOG_DERIVED_REUSABLE_ENTRIES,
];

/** type → 첫 primitive entry (등록 순서 — `componentCatalog.find` 와 같은 답). */
const PRIMITIVE_BY_TYPE: ReadonlyMap<
  string,
  Extract<ComponentCatalogEntry, { kind: "primitive" }>
> = (() => {
  const map = new Map<
    string,
    Extract<ComponentCatalogEntry, { kind: "primitive" }>
  >();
  for (const entry of componentCatalog)
    if (entry.kind === "primitive" && !map.has(entry.type))
      map.set(entry.type, entry);
  return map;
})();

/** ADR-353 — which registrations a library read may see (a scope · a trace); absent = all. */
let registrationFilter: ((type: string) => boolean) | undefined;

/**
 * ADR-353 — the primitive registration (binding) of `type` as library generation reads it. One
 * accessor, so a scoped library reads only what its scope installs and a build-time trace records
 * what a definition read (`withRegistrationFilter`).
 */
export function primitiveRegistration(
  type: string,
): Extract<ComponentCatalogEntry, { kind: "primitive" }> | undefined {
  if (registrationFilter && !registrationFilter(type)) return undefined;
  return PRIMITIVE_BY_TYPE.get(type);
}

/** Every type with a primitive registration the current read may see (registration order). */
export function primitiveRegistrationTypes(): string[] {
  const types = [...PRIMITIVE_BY_TYPE.keys()];
  return registrationFilter ? types.filter(registrationFilter) : types;
}

/**
 * Run the synchronous `read` seeing only the registrations `filter` allows (it is called with
 * every type a read asks for — a recorder returns `true`). Build · test · scoped generation only.
 */
export function withRegistrationFilter<T>(
  filter: (type: string) => boolean,
  read: () => T,
): T {
  const previous = registrationFilter;
  registrationFilter = previous
    ? (type) => previous(type) && filter(type)
    : filter;
  try {
    return read();
  } finally {
    registrationFilter = previous;
  }
}

/**
 * type → catalog entry 조회 (O(1)) — **kind ≠ reusable 전용** (ADR-148 인덱스 2원화).
 * 렌더·binding·defaultProps 소비자 경계: reusable instance 는 canonical `type:"ref"` 라
 * 렌더 경로가 이 인덱스로 reusable entry 를 조회할 일이 없고, resolve 된 origin 자식
 * (primitive type)만 조회한다. 동명 type(Toolbar/Form)의 primitive/reusable 충돌은
 * 인덱스 분리로 해소 — 생성·팔레트는 `REUSABLE_BY_TYPE` 사용.
 */
const CATALOG_BY_TYPE: ReadonlyMap<string, ComponentCatalogEntry> = new Map(
  componentCatalog.filter((e) => e.kind !== "reusable").map((e) => [e.type, e]),
);

/** type → reusable entry 조회 (O(1)) — 생성·팔레트·entryUniverse facet 전용. */
const REUSABLE_BY_TYPE: ReadonlyMap<
  string,
  Extract<ComponentCatalogEntry, { kind: "reusable" }>
> = new Map(
  componentCatalog
    .filter(
      (e): e is Extract<ComponentCatalogEntry, { kind: "reusable" }> =>
        e.kind === "reusable",
    )
    .map((e) => [e.type, e]),
);

export function getCatalogEntry(
  type: string,
): ComponentCatalogEntry | undefined {
  return CATALOG_BY_TYPE.get(type);
}

/** ADR-148: type → reusable entry (생성·팔레트 소비자 전용 — 렌더 경로 사용 금지). */
export function getReusableEntry(
  type: string,
): Extract<ComponentCatalogEntry, { kind: "reusable" }> | undefined {
  return REUSABLE_BY_TYPE.get(type);
}

/** ADR-148: type → reusable origin 문서 id (없으면 null). */
export function getReusableOriginId(type: string): string | null {
  return REUSABLE_BY_TYPE.get(type)?.reusableId ?? null;
}

/** ADR-148: 등록된 모든 reusable entry (ensurer 순회·불변식 test 소비). */
export function getReusableEntries(): ReadonlyArray<
  Extract<ComponentCatalogEntry, { kind: "reusable" }>
> {
  return [...REUSABLE_BY_TYPE.values()];
}

/**
 * type → palette 표시 메타(`PanelMeta`) 조회. ComponentList 파생 SSOT 진입점
 * (ADR-912 6 registry collapse §2-5 #1). category/label/icon/layoutOnly 의 단일 source —
 * builder ComponentList 의 정적 배열을 본 메타 파생으로 대체한다.
 */
export function getPanelMeta(type: string): PanelMeta | undefined {
  return CATALOG_BY_TYPE.get(type)?.panel;
}

/**
 * `cutover === "catalog"` 인 type 집합 — DOM(Preview)/Inspector/Skia catalog 게이트의 파생 source.
 * **ADR-912 단계 5 step 1 (2026-06-04)**: skiaLegacy 0건 도달 → 본 집합이 DOM/Skia 공통 전환
 * 집합. native(frame/Slot)는 cutover 개념 없음(metadata-only)으로 제외.
 */
const CATALOG_CUTOVER_TYPES: ReadonlySet<string> = new Set(
  componentCatalog
    // native(frame/Slot)는 cutover 개념 없음 — metadata-only, canonical-native 렌더 유지.
    .filter((e) => e.kind !== "native" && e.cutover === "catalog")
    .map((e) => e.type),
);

export function getCatalogCutoverTypes(): ReadonlySet<string> {
  return CATALOG_CUTOVER_TYPES;
}

/**
 * type → catalog binding accepts 의 default 집합 (D2/D3 prop default 의 SSOT).
 *
 * **ADR-912 6 registry collapse §2-5 #3 (Factory/default props)**: `primitive` entry 의
 * `binding.props.accepts` 를 순회하며 `contract.default !== undefined` 인 키만 모은다.
 * variant/size/fillStyle/type/strokeWidth/staticColor 등 visual·enum·number default 가
 * 대상 — 이것이 컴포넌트 초기 props 의 catalog-파생 base 다.
 *
 * builder 의 `deriveDefaultPropsFromCatalog(type)` 가 이 base 위에 builder-local override
 * (children placeholder 텍스트 / name / style 등 catalog 에 표현 못 하는 잔여)를 합성하여
 * `createDefault{Type}Props()` 손-코딩을 대체한다. ComponentList(#1) 의 catalog.panel 파생과
 * 동형 — catalog SSOT + builder-local overlay 2층.
 *
 * `reusable`/`native` entry 는 binding 이 없어 빈 객체를 반환한다(파생 대상 0, factory-local).
 */
export function getCatalogDefaultProps(
  type: string,
): Readonly<Record<string, unknown>> {
  const entry = CATALOG_BY_TYPE.get(type);
  if (!entry || entry.kind !== "primitive") return {};
  const accepts = entry.binding.props.accepts;
  const defaults: Record<string, unknown> = {};
  for (const key of Object.keys(accepts)) {
    const contract = accepts[key];
    if (contract.default !== undefined) defaults[key] = contract.default;
  }
  return defaults;
}

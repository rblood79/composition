/**
 * 중첩 제약 — 캔버스는 RAC 를 그리는 도구라 아래 세 층을 **상속**한다. 빌더가 규칙을
 * 정하는 게 아니라 아래에 이미 있는 제약을 읽는다 (2026-09-08 사용자 전제, 메모리
 * `feedback-canvas-draws-rac-inherits-html-content-model`).
 *
 * | 층                | 소유자              | 근거                                                                  |
 * | ----------------- | ------------------- | --------------------------------------------------------------------- |
 * | `pen-structure`   | Pen 스키마          | `CanHaveChildren` = frame·group 뿐. composition 의 `toPencilType` 이   |
 * |                   |                     | 나머지를 전부 frame 으로 내므로 실제 leaf 는 `Text`·`Icon` 뿐          |
 * | `rac-composition` | RAC 컴포넌트 계약   | Select ⊃ ListBox ⊃ ListBoxItem · Tabs ⊃ TabList + TabPanel — 합성 부품 |
 * |                   |                     | 은 소유자 밖에서 뜻이 없고, 컬렉션 컨테이너는 자기 item 만 읽는다        |
 * | `html-content`    | HTML 표준·브라우저  | interactive ⊄ button/a · form ⊄ form · 블록 ⊄ p · h1-h6 · label              |
 * |                   |                     | (React DEV `validateDOMNesting` 이 Preview 에서 같은 목록을 경고한다)   |
 *
 * 규칙은 canonical 스키마가 아니라 catalog 층에 둔다 — canonical 은 Pen 형태를 유지하고
 * (Pen 에는 의미 제약이 없다), 여기 표는 손으로 쓰는 컴포넌트별 허용 목록이 아니라 RAC
 * 계약·렌더 결과의 관찰이다 (ADR-142 no-classification 과 충돌하지 않는다).
 *
 * 소비처: canonical 변이 경계 (`canonicalMutations.ts` — fail-closed 백스톱) · 캔버스
 * drop · 붙여넣기 · AI tool (preflight + 가까운 유효 부모로 이동) · pencil export.
 *
 * 한계 (Phase 1): `ref` 노드는 원본 타입을 해석하지 않고 통과시킨다. 원본 해석은
 * 소비처가 `resolveRefType` 로 넘길 수 있다.
 */

import {
  GROUP_ITEM_TYPES,
  componentContractMap,
  componentTypeSet,
  containerTypeSet,
  getComponentTraits,
} from "../../domain/componentTraits";
import {
  originDefinitions,
  originLibraryEpoch,
  originTemplates,
} from "../document/originLibrarySource";
import { COLLECTION_TYPE_TABLE } from "../document/collectionItems";
import { RAC_OPTIONAL_PARTS, RAC_REQUIRED_PARTS } from "./requiredParts";

export type NestingLayer = "pen-structure" | "rac-composition" | "html-content";

export interface NestingViolation {
  layer: NestingLayer;
  /** 검사한 부모 타입. 조상 규칙에 걸린 경우 실제로 걸린 조상 타입. */
  parentType: string;
  childType: string;
  /** 사람이 읽는 이유 — 기술 용어는 영어 그대로. 소비처는 아래 구조 필드로 문구를 만든다. */
  reason: string;
  /** 합성 부품이 필요로 하는 소유자 (층 2-b). */
  owners?: readonly string[];
  /** 컬렉션 컨테이너가 읽는 자식 (층 2-a) 또는 self-compose 컨테이너가 인식하는 sub-part. */
  allowedChildren?: readonly string[];
  /** 부모가 자식을 전혀 가질 수 없는 leaf 다 (Pen leaf 또는 DOM void/self-contained). */
  leafParent?: true;
}

export interface NestingCheckInput {
  /** 직계 부모 타입. `null` = document 루트. */
  parentType: string | null;
  childType: string;
  /** 부모부터 루트까지, 가까운 순. `parentType` 을 포함해도 되고 안 해도 된다. */
  ancestorTypes?: readonly string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// 층 1 — Pen 구조
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Pen 스키마에서 `CanHaveChildren` 이 아닌 타입으로 export 되는 canonical 타입.
 * `toPencilType` (`packages/shared/src/types/pencil-adapter.types.ts`) 이 `Text → text`,
 * `Icon → icon_font` 로 내고 나머지는 전부 `frame` 이다.
 */
export const PEN_LEAF_TYPES: ReadonlySet<string> = new Set(["Text", "Icon"]);

// ─────────────────────────────────────────────────────────────────────────────
// 층 2 — RAC 합성
// ─────────────────────────────────────────────────────────────────────────────

// 층 2 의 세 표 (strict 컬렉션 · 직계 자식 · 소유자) 는 타입 특성 표 (`domain/componentTraits.ts`) 의
// `container: "collection"` · `children` · `owners` 열에서 파생한다 (ADR-236 Phase 2). 항목은 RAC 문서의
// 합성 계약 + composition 팩토리가 실제로 만드는 트리로 검증한다
// (`apps/builder/src/builder/factories/__tests__/factoryNestingOracle.test.ts`).

/**
 * 항목 목록 부품 (ADR-256 Decision 4 — RAC collection): 직계 자식으로 항목만 받는다. 레이아웃 래퍼도
 * 못 들어간다 — 설치 RAC 는 항목이 아닌 자식을 버린다 (G0 ② 실행 결과). 표의 `children` 열이 있는 행.
 */
export const STRICT_COLLECTION_PARENT_TYPES: ReadonlySet<string> =
  containerTypeSet("collection");

/** 항목 목록 부품 → 받는 항목 type (표의 `children` 열). */
export const RAC_COLLECTION_CHILD_TYPES: Readonly<
  Record<string, readonly string[]>
> = componentContractMap("children");

/**
 * 빈 상태 내용 (RAC `renderEmptyState` — S2 예제의 IllustratedMessage, 2026-10-23 사용자 결정): 이
 * 컬렉션들은 항목 밖에 이 type 하나를 직계 자식으로 받고, 항목이 없을 때만 그린다.
 */
export const CATALOG_EMPTY_STATE_TYPE = "IllustratedMessage";
export const CATALOG_EMPTY_STATE_COLLECTIONS: ReadonlySet<string> =
  componentTypeSet("emptyStateCollection");

/**
 * A collection's empty-state type: S2 Menu's is a line of text (`Menu.tsx` `renderEmptyState` —
 * 「No results」, 2026-11-18 사용자 결정 「S2 대로 글자 한 줄」), the others' an IllustratedMessage.
 */
export function catalogEmptyStateType(collectionType: string): string {
  return collectionType === "Menu" ? "Text" : CATALOG_EMPTY_STATE_TYPE;
}

/** Whether a child of `parentType` is that collection's empty state (its direct empty-state node). */
export function catalogIsEmptyState(
  childType: string,
  parentType: string | null | undefined,
): boolean {
  return (
    !!parentType &&
    CATALOG_EMPTY_STATE_COLLECTIONS.has(parentType) &&
    childType === catalogEmptyStateType(parentType)
  );
}

/**
 * S2 `renderActionBar` (CardView · TableView · TreeView — S2 체크리스트 부록 D.3 2단계, 2026-11-23):
 * 이 컬렉션들은 항목 밖에 ActionBar 하나를 직계 자식으로 받는다 — 그 막대의 개수 · 지우기는 컬렉션의
 * 선택이고, 막대는 컬렉션 아래쪽에 겹쳐 뜬다 (S2 `useActionBarContainer`).
 */
export const CATALOG_ACTION_BAR_TYPE = "ActionBar";
export const CATALOG_ACTION_BAR_COLLECTIONS: ReadonlySet<string> =
  componentTypeSet("actionBarCollection");

/** Whether a child of `parentType` is that collection's action bar (its direct ActionBar). */
export function catalogIsLinkedActionBar(
  childType: string,
  parentType: string | null | undefined,
): boolean {
  return (
    !!parentType &&
    CATALOG_ACTION_BAR_COLLECTIONS.has(parentType) &&
    childType === CATALOG_ACTION_BAR_TYPE
  );
}

/**
 * 합성 부품이 뜻을 갖기 위해 조상 어딘가에 있어야 하는 소유자. 직계가 아니어도 된다
 * (Tab 은 TabList 안, TabList 는 Tabs 안 — 두 단계 모두 검사된다).
 */
export const RAC_SUBPART_OWNER_TYPES: Readonly<
  Record<string, readonly string[]>
> = componentContractMap("owners");

// (ADR-256 Phase 11: the unconverted-family limit table (`UNCONVERTED_FAMILY_LIMITS`) is gone — every
//  family draws its node tree. Its last rows: ColorSwatchPicker · the S2-named table were RAC
//  collections (`componentTraits` items), Pagination · Toast · ColorPicker draw their children in
//  order. ADR-277: the table is one type, Table.)

/**
 * 부품 host 루트 바로 아래에 설 수 있는 감싸개 — 부품 명령이 만드는 것만: 도움말의 라벨 행 `FieldLabel`
 * (ADR-259, `contextualHelpCommand.ts`) · 앞 글자의 control `Group` (S2 `FieldGroup`, `fieldPrefixCommand.ts`) ·
 * 부품을 묶는 `frame` (ADR-256 Phase 2 리뷰 — RAC context 는 래퍼를 건너 부품에 닿는다, `requiredParts.ts`).
 * `Slot` 은 넣지 않는다 — Slot 자리의 넣기 목록은 자유 내용이라 「부품만」 이 한 단계로 우회된다.
 */
export const PART_WRAPPER_TYPES: readonly string[] = [
  "FieldLabel",
  "frame",
  "Group",
];

/** Wrappers whose template contents stay parts of their host (`derivePartsHosts`). */
const ROW_WRAPPER_TYPES: ReadonlySet<string> = new Set([
  "FieldLabel",
  "SliderLabelContainer",
  "SliderFieldInput",
]);
type LibraryTemplateNodeLike = { readonly children: readonly unknown[] };

/** 팔레트 type 이 아닌 code-catalog 정의 id 의 type 이름 (template 자식이 쓰는 둘). */
const CODE_CATALOG_DEFINITION_NAMES: Readonly<Record<string, string>> = {
  "lib:definition:text": "Text",
  "lib:definition:heading": "Heading",
};

/**
 * 부품만 받는 host (2026-11-09 사용자 보고 「TextField 안에 TextField · Badge 안에 Button · TagGroup 안에
 * TextField 가 들어간다」) — **원본 template 에서 파생**한다: 합성 원본의 루트가 slot 이 아니고 부품
 * (template 자식) 을 가지면, 그 루트 type 은 직계 자식으로 자기 부품만 받는다. 자유 내용은 원본이 slot 으로
 * 연 자리 (Card 의 Content · Dialog 의 content region · TagGroup 의 TagList · ToggleButtonGroup 의 루트 slot)
 * 에만 들어간다 — pen.dev 「content goes into slots only」 (ADR-261 사용자 결정 2) · ADR-278. 루트 자체가
 * slot 인 원본 (Toolbar · Form · ButtonGroup …) 과 부품 없는 루트 (Badge · Link — 글자는 prop, `DOM_LEAF_TYPES`)
 * 는 여기 없다. 컬렉션 항목 (ListBoxItem · MenuItem · Tag · Tab …) 은 S2 가 slot 내용 (Text · Icon · Image …) 을
 * 자유롭게 받으므로 뺀다 — 과잉 제약이 더 위험하다 (2026-09-08). RAC 가 요구하는 부품의 대안
 * (`RAC_REQUIRED_PARTS` — MenuTrigger 의 Button · ActionButton) 과 그룹의 항목 (`GROUP_ITEM_TYPES` — 명령이
 * 묶음 노드로 옮긴다) 도 받는다. 소유자는 D2 (S2 anatomy = 원본 template) 다.
 */
function derivePartsHosts(): Readonly<Record<string, readonly string[]>> {
  const templates = new Map(
    originTemplates().map((node) => [String(node.id), node]),
  );
  const originNames = new Map(
    originDefinitions().map((definition) => [
      String(definition.id),
      definition.name.split("/")[0]!,
    ]),
  );
  const typeOf = (definitionId: string): string | undefined =>
    originNames.get(definitionId) ??
    CODE_CATALOG_DEFINITION_NAMES[definitionId] ??
    (definitionId.startsWith("lib:definition:type-")
      ? definitionId.slice("lib:definition:type-".length)
      : undefined);
  // Collection items (ListBoxItem · Tag · Tab · Column …): S2 lets them hold slot content freely —
  // unless the item's origin opens slots of its own (a Card in a CardView: its content goes there).
  const items = new Set([
    ...componentTypeSet("staticCollectionItem"),
    ...componentTypeSet("selectionItem"),
    ...Object.entries(RAC_COLLECTION_CHILD_TYPES).flatMap(
      ([parent, children]) =>
        STRICT_COLLECTION_PARENT_TYPES.has(parent) ? children : [],
    ),
  ]);
  const opensSlot = (id: string): boolean => {
    const node = templates.get(id);
    return Boolean(
      node &&
      (node.slot || node.children.some((child) => opensSlot(String(child)))),
    );
  };
  const hosts = new Map<string, Set<string>>();
  for (const definition of originDefinitions()) {
    const root = definition.templateRootId
      ? templates.get(String(definition.templateRootId))
      : undefined;
    // A root that is itself an instance of another origin (a variant — Button/Hover) adds nothing.
    if (
      !root ||
      !root.children.length ||
      !String(root.definitionId).startsWith("lib:definition:type-")
    )
      continue;
    const host = typeOf(String(root.definitionId))!;
    // `frame` is the layout box of every page: an origin rooted in one (an App header) does not
    // limit what any other frame takes.
    if (host === "frame") continue;
    // A root slot opens the root to free content (Toolbar · Form · ToggleButtonGroup) — unless the root
    // holds a part RAC requires: then the slot only makes the placed copy own its parts (ADR-310 Phase 2 —
    // Tabs owns its TabList · Tab · TabPanel nodes, and still takes only its parts).
    if (
      root.slot &&
      !root.children.some((childId) => {
        const type = typeOf(
          String(templates.get(String(childId))!.definitionId),
        );
        return (RAC_REQUIRED_PARTS[host] ?? []).some((alternatives) =>
          alternatives.includes(type!),
        );
      })
    )
      continue;
    if (
      (items.has(host) && !opensSlot(String(root.id))) ||
      RAC_COLLECTION_CHILD_TYPES[host] ||
      PEN_LEAF_TYPES.has(host) ||
      DOM_LEAF_TYPES.has(host)
    )
      continue;
    const parts = hosts.get(host) ?? new Set<string>();
    hosts.set(host, parts);
    for (const childId of root.children) {
      const child = templates.get(String(childId))!;
      const type = typeOf(String(child.definitionId));
      if (type) parts.add(type);
      // A label row (S2 `FieldLabel` — 2026-11-18) stands in its Label's place: what it holds stays
      // a part of the host too (a field placed before the row, a Label taken out of it). So do a
      // Slider's label container · field input (S2 `labelContainer` · `fieldInput()`, 2026-11-18) —
      // and the label row in its label container.
      const addRowParts = (row: LibraryTemplateNodeLike) => {
        for (const inRow of row.children) {
          const node = templates.get(String(inRow))!;
          const rowPart = typeOf(String(node.definitionId));
          if (!rowPart) continue;
          parts.add(rowPart);
          if (rowPart === "FieldLabel") addRowParts(node);
        }
      };
      if (type && ROW_WRAPPER_TYPES.has(type)) addRowParts(child);
    }
  }
  for (const [host, parts] of hosts) {
    for (const alternatives of RAC_REQUIRED_PARTS[host] ?? [])
      for (const type of alternatives) parts.add(type);
    for (const type of RAC_OPTIONAL_PARTS[host] ?? []) parts.add(type);
    for (const type of GROUP_ITEM_TYPES[host] ?? []) parts.add(type);
    for (const type of PART_WRAPPER_TYPES) parts.add(type);
  }
  return Object.fromEntries(
    [...hosts].map(([host, parts]) => [host, [...parts]]),
  );
}

let partsHosts: Readonly<Record<string, readonly string[]>> | undefined;
/** The origins the hosts were derived from (ADR-353 — a Publish document installs its own). */
let partsHostsEpoch = -1;

/**
 * host → 직계 자식으로 받는 type 전부 (원본 부품 · 필수 부품 대안 · 그룹 항목 · 감싸개). 첫 호출에 한 번
 * 파생한다 (이 파일의 leaf 표가 선언된 뒤 — 모듈 init 에서 돌리면 TDZ).
 */
export function catalogPartsHostTypes(): Readonly<
  Record<string, readonly string[]>
> {
  const epoch = originLibraryEpoch();
  if (!partsHosts || partsHostsEpoch !== epoch) {
    partsHosts = derivePartsHosts();
    partsHostsEpoch = epoch;
  }
  return partsHosts;
}

/** 부품 host 가 직계 자식으로 받는 type 전부. `undefined` = 부품 host 가 아니다. */
export function catalogHostParts(type: string): readonly string[] | undefined {
  return catalogPartsHostTypes()[type];
}

/**
 * 부품이 받는 자식의 종류 (ADR-256 Decision 4) — 중첩 판정 · 넣기 목록 · slot 표시가 같이 읽는다.
 * `parts` (2026-11-09): 자기 부품만 (`catalogPartsHostTypes`) — 팔레트 · 붙여넣기 · 넣기 목록은 아무것도
 * 넣지 않고 (상위로 옮긴다), 부품은 자기 명령 (prefix · 도움말 · 원본 template · 그룹 "+") 으로만 선다.
 */
export type CatalogChildKind =
  | { readonly kind: "leaf" }
  | { readonly kind: "items"; readonly items: readonly string[] }
  | { readonly kind: "parts"; readonly parts: readonly string[] }
  | { readonly kind: "free" };

export function catalogChildKind(type: string): CatalogChildKind {
  if (PEN_LEAF_TYPES.has(type) || DOM_LEAF_TYPES.has(type))
    return { kind: "leaf" };
  const items = RAC_COLLECTION_CHILD_TYPES[type];
  if (items) return { kind: "items", items };
  const parts = catalogHostParts(type);
  return parts ? { kind: "parts", parts } : { kind: "free" };
}

/**
 * DOM 이 자식을 그릴 자리가 없는 타입 — `<img>`·`<input>`·`<hr>` 같은 void 요소, SVG/데이터
 * 로만 그리는 컴포넌트, 값을 props 로만 받는 합성 부품. canonical 자식을 넣어도 Preview 에
 * 도달하지 않는다.
 */
export const DOM_LEAF_TYPES: ReadonlySet<string> = new Set([
  // 2026-11-09: 글자 · 글리프가 prop 인 합성 (binding `children: string`) — 자식 노드를 그릴 자리가 없다
  //   (사용자 보고 「Badge 안에 Button」).
  "Badge",
  "StatusLight",
  "Link",
  // (Image — S2 `renderError`, 2026-11-23: the nodes in it are its error content — `catalogImageFallbackHidden`.)
  "Avatar",
  "Chart",
  "ProgressCircle",
  // (ADR-321 — its stars are its own: the DOM renders no node put in it, the Canvas drew one.)
  "Rating",
  "DataTable",
  "Separator",
  // (Skeleton — ADR-314: an S2 context around content, no longer a placeholder leaf.)
  "Input",
  // (DateInput — ADR-256 Phase 9: it holds its segment template.)
  "Illustration",
  // (SelectValue — S2 체크리스트 §9.3: the nodes in it are its value's shape, S2 `renderValue`.)
  "ColorSwatch",
  // (ColorArea · ColorSlider · ColorWheel — ADR-258 Phase 2: they hold their thumb · track nodes.)
  "ColorThumb",
  "ColorWheelTrack",
  "SliderThumb",
  "SliderOutput",
  "SliderFill",
  // ADR-256 Phase 8a: the arrow's svg is the binding's (the reference starter's).
  "OverlayArrow",
  "MeterValue",
  // (MeterTrack — ADR-256 Phase 7b: the track holds the fill and free content.)
  "MeterFill",
  "ProgressBarValue",
  // (ProgressBarTrack — ADR-256 Phase 7a: the reference `div.track` holds the fill and free content.)
  "ProgressBarFill",
  // (CalendarGrid · CalendarHeader — ADR-256 Phase 9: the grid holds its cell template, the header
  //  its nav Buttons and heading.)
]);

// ─────────────────────────────────────────────────────────────────────────────
// 층 3 — HTML 의미
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 루트가 `<button>` 또는 `<a>` 로 렌더되는 타입. HTML 은 interactive content 를 이
 * 둘의 자손으로 두지 못하게 한다 (조상 전체에 적용).
 */
export const HTML_INTERACTIVE_HOST_TYPES: ReadonlySet<string> = new Set([
  "Button",
  "ToggleButton",
  "SegmentedControlItem",
  "Link",
  // ADR-300: an S2 SideNavItemLink is RAC `Link` (`<a>`).
  "SideNavItemLink",
  // ADR-256 Phase 3: Checkbox 의 누르는 자리는 RAC `CheckboxButton` — `<label>` 안의 숨은 checkbox 가 그
  //   label 의 control 이다. 다른 interactive · labelable 요소를 그 안에 두지 않는다 (루트 CheckboxField 는
  //   `div` 라 host 가 아니다 — Description · FieldError 를 받는다).
  "CheckboxButton",
  "SwitchButton",
  "RadioButton",
]);

/**
 * 같은 type 을 자손으로 받지 않는 부품 (사용자 2026-10-09 「checkbox, radio 안에도 동일한
 * checkbox, radio 를 넣으면 안되는게 맞다」 — button 안 button 과 같다). 바깥 루트가 `div` 라 HTML 은
 * 막지 않지만, 선택 하나를 나타내는 부품 안에 같은 부품을 두면 그룹 값 · size 가 어느 항목의
 * 것인지 갈린다 (Codex Round 21). Tag 는 TagList 의 항목 하나 (`role=row`) 다.
 */
export const NO_SELF_NESTING_TYPES: ReadonlySet<string> = new Set([
  "Checkbox",
  "Radio",
  "Switch",
  "Tag",
  // ADR-256 Phase 10: an S2 ButtonGroup · AvatarGroup holds free content now (the limit rows are
  // gone), but a group inside its own kind would split whose size · disabled context its members take.
  "ButtonGroup",
  "AvatarGroup",
  // ADR-256 Phase 11: a Toast holds free content now (its limit row is gone), but an alert inside an
  // alert would announce twice — the same rule the limit row gave.
  "Toast",
]);

/**
 * 컬렉션 항목 → 그 항목을 담는 컬렉션 (항목 안에 항목이 있는 Tree · SideNav · Cascader · Table 은 뺀다). 항목 바로 안에
 * 같은 항목을 두면 RAC 는 그것을 항목으로 읽지 않는다 — Breadcrumb 안 Breadcrumb 은 `<a>` 안 `<a>` 였다 (2026-12-29,
 * 고른 항목에 붙여넣기). 안에 자기 컬렉션이 따로 있으면 그 컬렉션의 항목이라 괜찮다.
 */
const FLAT_COLLECTION_ITEM_HOSTS: ReadonlyMap<
  string,
  ReadonlySet<string>
> = new Map(
  COLLECTION_TYPE_TABLE.filter((row) => !row.recursive).map((row) => [
    row.item,
    new Set([row.owner, ...(row.list ? [row.list] : [])]),
  ]),
);

/** HTML interactive content 또는 labelable control 로 렌더되는 타입. */
export const HTML_INTERACTIVE_TYPES: ReadonlySet<string> = new Set([
  "Button",
  "ToggleButton",
  "SegmentedControlItem",
  "ToggleButtonGroup",
  "SegmentedControl",
  "Link",
  "Checkbox",
  "CheckboxButton",
  "CheckboxGroup",
  "Radio",
  "RadioButton",
  "RadioGroup",
  "Switch",
  "SwitchButton",
  "Slider",
  "RangeSlider",
  "SliderThumb",
  "ColorThumb",
  "TextField",
  "TextArea",
  "NumberField",
  "SearchField",
  "ComboBox",
  "Select",
  "Cascader",
  "DatePicker",
  "DateRangePicker",
  "DateField",
  "TimeField",
  "DateInput",
  "ColorField",
  "ColorPicker",
  "ColorArea",
  "ColorSlider",
  "ColorWheel",
  "ColorSwatchPicker",
  "FileTrigger",
  "DropZone",
  "Input",
  "Menu",
  "MenuItem",
  "ListBox",
  "ListBoxItem",
  "GridList",
  "GridListItem",
  "Tabs",
  "TabList",
  "Tab",
  "Disclosure",
  "Tree",
  // ADR-300: RAC NavigationTree (`role=treegrid`) and its link.
  "SideNav",
  "SideNavItemLink",
  "Table",
  "Calendar",
  "RangeCalendar",
  "TagGroup",
  "Tag",
  "Toolbar",
  "Pagination",
  "Breadcrumbs",
]);

/** 루트가 `<form>` 인 타입. form 은 form 의 자손이 될 수 없다. */
export const HTML_FORM_TYPES: ReadonlySet<string> = new Set(["Form"]);

/**
 * 루트가 phrasing content 만 담는 요소 (`<p>` · `<h1..6>` · `<label>` · `<code>` ·
 * `<kbd>`) 로 렌더되는 타입. 블록을 넣으면 브라우저가 요소를 쪼개거나 React 가 경고한다.
 */
export const HTML_PHRASING_ONLY_PARENT_TYPES: ReadonlySet<string> = new Set([
  "Paragraph",
  "Heading",
  "Label",
  "Code",
  "Kbd",
  "Keyboard",
  "Description",
]);

/** phrasing content 로 렌더되어 위 부모 안에 들어갈 수 있는 타입. */
export const HTML_PHRASING_CHILD_TYPES: ReadonlySet<string> = new Set([
  "Text",
  "Icon",
  "Link",
  "Kbd",
  "Keyboard",
  "Code",
  "Image",
  "Badge",
  "Avatar",
  "Button",
  "ToggleButton",
  "SegmentedControlItem",
  "Checkbox",
  "Radio",
  "Switch",
  "Tag",
  "StatusLight",
  "ColorSwatch",
  "Input",
]);

// ─────────────────────────────────────────────────────────────────────────────
// 판정
// ─────────────────────────────────────────────────────────────────────────────

/** 원본 타입을 해석하지 않은 인스턴스 — 통과 (Phase 1 한계). */
const OPAQUE_TYPES: ReadonlySet<string> = new Set(["ref"]);

function isOpaque(type: string | null): boolean {
  return type === null || OPAQUE_TYPES.has(type);
}

/**
 * 부모·조상 사슬 아래에 `childType` 을 둘 수 있는가. 위반이면 첫 위반을 돌려준다.
 * 검사 순서 = 표의 층 순서 (Pen 구조 → RAC 합성 → HTML 의미). 한 쌍이 여러 층에
 * 걸리면 가장 구조적인 층이 이유가 된다.
 */
export function resolveNestingViolation(
  input: NestingCheckInput,
): NestingViolation | null {
  const { parentType, childType } = input;
  const ancestors = normalizeAncestors(parentType, input.ancestorTypes);

  if (isOpaque(childType)) return null;

  // 층 1 — Pen 구조: leaf 는 자식을 가질 수 없다.
  if (parentType !== null && PEN_LEAF_TYPES.has(parentType)) {
    return {
      layer: "pen-structure",
      parentType,
      childType,
      reason: `${parentType} is a leaf in the Pen schema (exports as text/icon_font, no children)`,
      leafParent: true,
    };
  }

  // 층 3 (선행) — DOM void/self-contained: 자식을 그릴 자리가 없다.
  if (parentType !== null && DOM_LEAF_TYPES.has(parentType)) {
    return {
      layer: "html-content",
      parentType,
      childType,
      reason: `${parentType} renders a void or self-contained element and cannot hold children`,
      leafParent: true,
    };
  }

  // 층 2 — RAC 합성 (a): 항목 목록 부품 (RAC collection) 은 항목만 받는다 — 래퍼도 RAC 가 버린다.
  if (parentType !== null && !isOpaque(parentType)) {
    const allowed = RAC_COLLECTION_CHILD_TYPES[parentType];
    const emptyState = catalogIsEmptyState(childType, parentType);
    const actionBar = catalogIsLinkedActionBar(childType, parentType);
    if (allowed && !allowed.includes(childType) && !emptyState && !actionBar) {
      return {
        layer: "rac-composition",
        parentType,
        childType,
        reason: `${parentType} reads only ${allowed.join(" · ")} as direct children (RAC collection contract)`,
        allowedChildren: allowed,
      };
    }
  }

  // 층 2 — RAC 합성 (b): 합성 부품은 소유자 안에서만 뜻이 있다.
  const owners = RAC_SUBPART_OWNER_TYPES[childType];
  if (owners) {
    const ownerCandidates = getComponentTraits(childType)?.directOwner
      ? parentType === null
        ? []
        : [parentType]
      : ancestors;
    const hasOwner = ownerCandidates.some((type) => owners.includes(type));
    const hasOpaqueAncestor = ownerCandidates.some((type) => isOpaque(type));
    if (!hasOwner && !hasOpaqueAncestor) {
      return {
        layer: "rac-composition",
        parentType: parentType ?? "document",
        childType,
        reason: `${childType} needs ${owners.join(" or ")} as an ancestor (RAC compound contract)`,
        owners,
      };
    }
  }

  // 층 2 — RAC 합성 (c): 선택 하나를 나타내는 부품은 같은 부품을 자손으로 받지 않는다 (조상 전체).
  if (NO_SELF_NESTING_TYPES.has(childType) && ancestors.includes(childType)) {
    return {
      layer: "rac-composition",
      parentType: childType,
      childType,
      reason: `${childType} cannot be a descendant of another ${childType}`,
    };
  }

  // 층 2 — RAC 합성 (c-2): 컬렉션 항목은 같은 항목 안에 바로 들어가지 않는다 (사이에 자기 컬렉션이 없으면).
  const hosts = FLAT_COLLECTION_ITEM_HOSTS.get(childType);
  if (
    hosts &&
    ancestors.find((type) => type === childType || hosts.has(type)) ===
      childType
  ) {
    return {
      layer: "rac-composition",
      parentType: childType,
      childType,
      reason: `${childType} cannot be an item of another ${childType}`,
    };
  }

  // 층 3 — HTML 의미: interactive ⊄ button/a (조상 전체).
  if (HTML_INTERACTIVE_TYPES.has(childType)) {
    const host = ancestors.find((t) => HTML_INTERACTIVE_HOST_TYPES.has(t));
    if (host) {
      return {
        layer: "html-content",
        parentType: host,
        childType,
        reason: `${childType} is interactive content and cannot be a descendant of ${host} (<button>/<a>)`,
      };
    }
  }

  // 층 2 — RAC 합성 (d, 2026-11-09 — HTML interactive 뒤에: Button 안 Button 은 HTML 의 이유로 말한다): 부품 host (원본 루트가 slot 이 아닌 합성 — field · Card · Tabs · Toast …)
  // 는 자기 부품만 직계 자식으로 받는다; 자유 내용은 그 원본의 slot 자리로. 팔레트 · 붙여넣기가 선택한
  // host 를 겨냥하면 상위로 옮겨진다.
  if (parentType !== null && !isOpaque(parentType)) {
    const parts = catalogHostParts(parentType);
    if (parts && !parts.includes(childType)) {
      return {
        layer: "rac-composition",
        parentType,
        childType,
        reason: `${parentType} holds only its parts ${parts.join(" · ")} as direct children (its origin template — free content goes into its slots)`,
        allowedChildren: parts,
      };
    }
  }

  // 층 3 — HTML 의미: form ⊄ form (조상 전체).
  if (HTML_FORM_TYPES.has(childType)) {
    const host = ancestors.find((t) => HTML_FORM_TYPES.has(t));
    if (host) {
      return {
        layer: "html-content",
        parentType: host,
        childType,
        reason: `<form> cannot be a descendant of <form>`,
      };
    }
  }

  // 층 3 — HTML 의미: 블록 ⊄ phrasing 컨테이너 (직계).
  if (
    parentType !== null &&
    HTML_PHRASING_ONLY_PARENT_TYPES.has(parentType) &&
    !HTML_PHRASING_CHILD_TYPES.has(childType)
  ) {
    return {
      layer: "html-content",
      parentType,
      childType,
      reason: `${parentType} renders a phrasing-only element and cannot contain ${childType}`,
    };
  }

  return null;
}

export function canNest(
  parentType: string | null,
  childType: string,
  ancestorTypes?: readonly string[],
): boolean {
  return (
    resolveNestingViolation({ parentType, childType, ancestorTypes }) === null
  );
}

/**
 * 직계 부모가 위반이면 조상 사슬을 위로 올라가며 `childType` 을 둘 수 있는 첫 조상의
 * index 를 돌려준다 (0 = 직계 부모). 없으면 `-1`. 소비처는 이 index 로 drop 대상을
 * 옮기고 사용자에게 알린다 (거부 대신 이동 + 되돌리기).
 */
export function findClosestNestableAncestorIndex(
  childType: string,
  ancestorTypes: readonly string[],
): number {
  for (let i = 0; i < ancestorTypes.length; i += 1) {
    if (canNest(ancestorTypes[i], childType, ancestorTypes.slice(i))) return i;
  }
  return -1;
}

/**
 * 서브트리 전체를 검사한다 — 붙여넣기·팩토리 트리·문서 전체 검증용. 트리 안 모든
 * 부모-자식 쌍 + 루트를 `attachTo` 조상 사슬에 붙였을 때의 위반을 모은다.
 */
export function collectSubtreeNestingViolations(
  root: NestingTreeNode,
  attachTo: readonly string[],
): NestingViolation[] {
  const out: NestingViolation[] = [];
  const visit = (node: NestingTreeNode, ancestors: readonly string[]): void => {
    const violation = resolveNestingViolation({
      parentType: ancestors[0] ?? null,
      childType: node.type,
      ancestorTypes: ancestors,
    });
    if (violation) out.push(violation);
    const next = [node.type, ...ancestors];
    for (const child of node.children ?? []) visit(child, next);
  };
  visit(root, attachTo);
  return out;
}

export interface NestingTreeNode {
  type: string;
  children?: readonly NestingTreeNode[];
}

function normalizeAncestors(
  parentType: string | null,
  ancestorTypes: readonly string[] | undefined,
): readonly string[] {
  if (!ancestorTypes || ancestorTypes.length === 0) {
    return parentType === null ? [] : [parentType];
  }
  if (parentType !== null && ancestorTypes[0] !== parentType) {
    return [parentType, ...ancestorTypes];
  }
  return ancestorTypes;
}

import { isRacColorString } from "./colorValue";
import { catalogColumnSizeFits } from "./valueType";
import type {
  AuthoredValue,
  CatalogEntry,
  CatalogLibrary,
  DefinitionId,
  LibraryDefinitionId,
  LibraryTemplateId,
  PropWrites,
} from "./types";

/**
 * S2 1.8.0 강조 · quiet 축 (2026-10-10 — 조사 §4.2 B): 공개 prop 은 boolean (`isEmphasized` ·
 * `isQuiet`) 이고, rule 의 이 이름 변형이 켜지는 모양이다. resolver 가 내부 `variant`
 * (binding 의 `editorHidden` 운반 값) 를 파생하므로 Canvas (rule paint) 와 DOM (`data-*` ·
 * 생성 CSS) 은 종전 record 그대로 읽는다 — 두 consumer 의 코드 변경 0.
 */
export const CATALOG_BOOLEAN_VARIANTS: Readonly<
  Record<string, { readonly prop: string; readonly variant: string }>
> = {
  Checkbox: { prop: "isEmphasized", variant: "emphasized" },
  Switch: { prop: "isEmphasized", variant: "emphasized" },
  Radio: { prop: "isEmphasized", variant: "emphasized" },
  Tree: { prop: "isEmphasized", variant: "emphasized" },
  // (Its GridList's — `CATALOG_GROUP_TURNS_ON`.)
  GridListItem: { prop: "isQuiet", variant: "quiet" },
};

/**
 * S2 toggle 강조 context (`CheckboxGroup.tsx` `CheckboxContext` · RadioGroup 의 `FormContext`):
 * 그룹 안의 toggle 은 **그룹의** `isEmphasized` 를 쓴다 — S2 는 그룹 값이 toggle 자신의 prop 을
 * 이긴다 (`isInCheckboxGroup ? ctx?.isEmphasized : props.isEmphasized`). Radio 는 S2 에서 공개
 * prop 이 없는 context 전용 값이라 그룹으로만 켜진다. resolver `applyOwnerEmphasis`.
 */
export const CATALOG_EMPHASIS_FROM_GROUP: Readonly<Record<string, string>> = {
  Checkbox: "CheckboxGroup",
  Radio: "RadioGroup",
};

/** RAC 그룹 disabled는 자식의 false로 해제하지 않는다. 시각 prop은 presence에서 상속한다. */
export const CATALOG_GROUP_TURNS_ON: Readonly<
  Record<
    string,
    {
      readonly group: string;
      readonly keys: readonly string[];
      readonly overridesFalse?: boolean;
    }
  >
> = {
  ToggleButton: {
    group: "ToggleButtonGroup",
    keys: ["isDisabled"],
    overridesFalse: true,
  },
  // S2 ListView `isQuiet` is its items' (the item rule's `quiet` variant — `CATALOG_BOOLEAN_VARIANTS`):
  //   전에는 어느 쪽도 항목에 닿지 않았다 (shared GridList 의 데이터 행 경로만 읽었다).
  GridListItem: { group: "GridList", keys: ["isQuiet"] },
};

type PropValueMigration = (
  value: AuthoredValue,
) => Readonly<Record<string, AuthoredValue>>;

/** 전환 결과 "축 삭제" — 대체 write 없음. */
const DROP: Readonly<Record<string, AuthoredValue>> = {};

const emphasizedOf: PropValueMigration = (value) => {
  if (value === "emphasized") return { isEmphasized: true };
  return DROP;
};

/** 그룹 · Tree 의 옛 accent 변형 — S2 의 강조. */
const accentOf: PropValueMigration = (value) => {
  if (value === "accent") return { isEmphasized: true };
  return DROP;
};

const dropOf: PropValueMigration = () => DROP;

/**
 * ColorPicker `defaultValue` (ADR-359 Phase 1): the shared mode's starting color since ADR-349 — a color
 * stays wherever it is written. What is no color was dropped while the prop had no reader and still
 * is, so a file that held one opens; a picker that shares its color (`migratedWrites`) is refused it.
 */
const racColorOf: PropValueMigration = (value) =>
  isRacColorString(value) ? { defaultValue: value } : DROP;

/** 값 개명 — 표에 있는 값은 새 이름으로, 없는 값은 그대로 둔다 (rename 전환). */
const renameOf =
  (
    renames: Readonly<Record<string, string>>,
    prop = "variant",
  ): PropValueMigration =>
  (value) => ({
    [prop]: typeof value === "string" ? (renames[value] ?? value) : value,
  });

const meterOf = renameOf({ warning: "notice", critical: "negative" });

/**
 * ADR-256 Phase 9: a Calendar's month-only `maxVisibleMonths` is its RAC `visibleDuration` in
 * months (1 = the default, nothing written). A picker's is dropped — RAC's picker context does
 * not carry a duration; its calendar node owns one.
 */
const visibleMonthsOf: PropValueMigration = (value) =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 1
    ? { visibleDuration: { months: value } }
    : DROP;

/**
 * 2026-10-14 (사용자 「모든컴퍼넌트와 컴퍼넌트 자식들 전수조사후 불필요하게 등록된 프러퍼티 제거」 ·
 * S2 에 있지만 구현이 없는 것은 「지금은 제거」): props no consumer read — the Canvas and the DOM
 * looked the same whatever the value. Their old writes are dropped on load.
 *
 * - CardView `selectionStyle` (S2 — no selection style; `layout` was dropped too until 2026-10-26,
 *   when `waterfall` came in — `runtime/waterfall.ts`). CardView `density` and ColorSwatchPicker
 *   `density` · `rounding` were here until 2026-11-24 (S2 체크리스트 §9.1 — now the space between
 *   the cards · swatches and the swatches' corner).
 *   (ColorPicker `defaultValue` was here until ADR-359 Phase 1: it came back as the shared mode's
 *   starting color (ADR-349), and dropping it lost the color an author wrote on the shared origin —
 *   `racColorOf`.)
 * - GridListItem · Tag `children`: the item's text is its Text node's (`itemTextChildren`).
 * - Card `accentColor` (composition 확장 — S2 Card 에 없음, 2026-10-14 「한쪽만 반영되는 칸 고쳐」 ·
 *   「지금은 제거」): the DOM re-tinted the Card's subtree (`data-accent` → `--tint`), the Canvas has
 *   no subtree tint (its color tokens are one theme table) — the accent is the theme's tint.
 * - Avatar · AvatarGroup · Badge · StatusLight `isDisabled` (v3 · composition 확장 — S2 에 없음,
 *   2026-11-11 사용자 결정 「삭제」): a display-only component has nothing to disable.
 */
const UNUSED_PROPS = {
  CardView: {},
  ColorSwatchPicker: {},
  GridListItem: { children: dropOf },
  Tag: { children: dropOf },
  Card: { accentColor: dropOf },
  Avatar: { isDisabled: dropOf },
  AvatarGroup: { isDisabled: dropOf },
  Badge: { isDisabled: dropOf },
  StatusLight: { isDisabled: dropOf },
} as const satisfies Record<
  string,
  Readonly<Record<string, PropValueMigration>>
>;

/**
 * 로드 시 1회 전환 (사용자 결정 2026-10-10): 옛 문서의 S2 이전 prop 을 S2 표면으로 바꾼다.
 * type → 옛 prop → 새 값들 ({} = 축 삭제). `createCatalogGraph` 가 적용하므로 storage 로드 ·
 * import · publish · preview snapshot 이 한 길로 지난다 — 저장은 다음 변경의 autosave 가 한다.
 */
export const CATALOG_S2_PROP_MIGRATIONS: Readonly<
  Record<string, Readonly<Record<string, PropValueMigration>>>
> = {
  Checkbox: { variant: emphasizedOf },
  Switch: { variant: emphasizedOf },
  CheckboxGroup: { variant: accentOf },
  RadioGroup: { variant: accentOf },
  // Radio 의 강조는 S2 에서 그룹의 것 (context 전용) — per-Radio variant (accent · neutral ·
  // negative) 는 S2 에 없는 축이라 삭제. Form 의 outlined 도 S2 에 없다 (Form 은 isEmphasized
  // 를 자식 field 에 전달하는 context 소유자).
  Radio: { variant: dropOf },
  Form: { variant: dropOf },
  Tree: { variant: accentOf },
  // 값 변경 (조사 §4.2 C — 2026-10-10): Meter 계열 warning/critical → notice/negative,
  // InlineAlert info → informative, Tooltip 은 design-data 집합 (neutral · informative ·
  // negative — positive 는 삭제 → 기본 neutral), CardView 의 옛 default 는 삭제 → 기본 primary.
  Meter: { variant: meterOf },
  MeterFill: { variant: meterOf },
  MeterTrack: { variant: meterOf },
  MeterValue: { variant: meterOf },
  // InlineAlert fillStyle (2026-10-13): house outline · subtle · bold → S2 border · subtleFill ·
  // boldFill (rule `fillStyleValues`).
  InlineAlert: {
    variant: renameOf({ info: "informative" }),
    fillStyle: renameOf(
      { outline: "border", subtle: "subtleFill", bold: "boldFill" },
      "fillStyle",
    ),
  },
  Tooltip: {
    variant: (value) => {
      if (value === "info") return { variant: "informative" };
      if (value === "positive") return DROP;
      return { variant: value };
    },
  },
  // (Only the old `default` — the migration runs on every load, so a S2 value the author chose
  // stays: primary · secondary · tertiary · quiet.)
  CardView: {
    variant: (value) => (value === "default" ? DROP : { variant: value }),
    ...UNUSED_PROPS.CardView,
  },
  // TextField type (2026-10-13): S2 의 값에 number 가 없다 — 숫자 입력은 NumberField. 옛 number 는
  // 삭제 (기본 text), 나머지 값은 그대로.
  TextField: {
    type: (value) => (value === "number" ? DROP : { type: value }),
  },
  // 조사 §4.2 F (사용자 결정 2026-10-12 「S2 · RAC · v3 어디에도 없으면 지워」): 이 type 들의
  // `variant` 는 레퍼런스 어디에도 없는 축이라 삭제 — rule 은 기본 변형 하나만 남는다.
  // (ProgressBar 의 v3 `variant` 는 `overBackground` 하나 — S2 `staticColor` 가 그 자리다.)
  ...Object.fromEntries(
    [
      "ProgressBar",
      "ProgressBarFill",
      "ProgressBarTrack",
      "Table",
      "Separator",
      "ListBox",
      "GridList",
      "Accordion",
      "Toolbar",
      "FileTrigger",
      "Skeleton",
      "Pagination",
      "Nav",
      "Chart",
      // (Tabs: one `default` variant, no axis — S2 · v3 Tabs have none either.)
      "Tabs",
    ].map((type) => [type, { variant: dropOf }]),
  ),
  // (ColorSwatchPicker · ColorPicker: their `variant` too — 조사 §4.2 F, above.)
  ColorSwatchPicker: { variant: dropOf, ...UNUSED_PROPS.ColorSwatchPicker },
  ColorPicker: { variant: dropOf, defaultValue: racColorOf },
  GridListItem: UNUSED_PROPS.GridListItem,
  Tag: UNUSED_PROPS.Tag,
  Card: UNUSED_PROPS.Card,
  // Calendar size (사용자 2026-10-13 「size 삭제하고 레퍼런스처럼 폭에 반응하는 크기까지」): RAC · S2
  // Calendar take no size — a month follows its width. The calendar's and its parts' old `size` is
  // dropped. (CalendarGrid's `variant`: 조사 §4.2 F, above.)
  Calendar: {
    maxVisibleMonths: visibleMonthsOf,
    variant: dropOf,
    size: dropOf,
  },
  RangeCalendar: {
    maxVisibleMonths: visibleMonthsOf,
    variant: dropOf,
    size: dropOf,
  },
  CalendarMonth: { size: dropOf },
  CalendarHeader: { size: dropOf },
  CalendarHeading: { size: dropOf },
  CalendarGrid: { variant: dropOf, size: dropOf },
  DatePicker: { maxVisibleMonths: dropOf },
  DateRangePicker: { maxVisibleMonths: dropOf },
};

/**
 * S2 CardView context (2026-10-10 — `CardView.tsx` `ctx = {size, variant}`): CardView 의
 * `variant` 는 안의 Card 들이 입는다. 자기 값을 적은 Card 가 이긴다 (빈 자리만 채움 —
 * resolver `applyOwnerVariant` + 재해석 큐).
 */
export const CATALOG_VARIANT_FROM_OWNER: Readonly<Record<string, string>> = {
  Card: "CardView",
};

type MutablePropWrites = Record<string, PropWrites[string]>;

/** `writes` in S2 form — a new object, or `undefined` when nothing in it is old. */
function migratedWrites(
  writes: PropWrites | undefined,
  rules: Readonly<Record<string, PropValueMigration>> | undefined,
  /** The node's definition (its template) shares its color unless `writes` say otherwise. */
  sharesColor = false,
): MutablePropWrites | undefined {
  if (!writes || !rules) return undefined;
  let out: MutablePropWrites | undefined;
  for (const [key, migrate] of Object.entries(rules)) {
    const write = (out ?? writes)[key];
    if (!write) continue;
    if (migrate === racColorOf) {
      if (write.kind !== "set") continue;
      const mode = writes.sharesColor;
      if (mode ? mode.kind === "set" && mode.value === true : sharesColor)
        continue;
    }
    // (A value already in S2 form maps to itself — it is left as is.)
    if (write.kind === "set") {
      const next = Object.entries(migrate(write.value));
      if (
        next.length === 1 &&
        next[0]![0] === key &&
        next[0]![1] === write.value
      )
        continue;
    }
    out ??= { ...writes };
    delete out[key];
    if (write.kind !== "set") continue;
    for (const [nextKey, nextValue] of Object.entries(migrate(write.value)))
      // (작성된 새 형식 값이 있으면 그것이 이긴다 — 전환은 빈 자리만 채운다.)
      out[nextKey] ??= { kind: "set", value: nextValue };
  }
  return out;
}

/**
 * 옛 문서의 entry 들을 전환한다. 바뀐 entry 는 `entries` 의 그 자리에 새 객체로 들어가고 원래
 * entry 객체는 건드리지 않는다 — 호출자의 문서와 동결된 내보내기가 그대로 남는다 (ADR-359).
 * type 판정은 **라이브러리 정의 이름**만 쓴다 — 문서 정의 (사용자 원본) 는 이름이 사용자 소유라
 * 표와 우연히 겹칠 수 있어 건너뛴다 (그 안의 stale `variant` 값은 `resolveCatalogVariantName` 의
 * 기본 변형 폴백이 받는다).
 */
export function migrateCatalogEntriesS2(
  entries: Record<string, CatalogEntry>,
  library: CatalogLibrary,
): boolean {
  const rulesOf = (definitionId: DefinitionId | undefined) => {
    if (
      definitionId === undefined ||
      !definitionId.startsWith("lib:definition:")
    )
      return undefined;
    const name = library.definitions.get(
      definitionId as LibraryDefinitionId,
    )?.name;
    // (the shared origin is a ColorPicker of another name)
    if (name === "ColorPicker/Shared")
      return CATALOG_S2_PROP_MIGRATIONS.ColorPicker;
    return name ? CATALOG_S2_PROP_MIGRATIONS[name] : undefined;
  };
  let changed = false;
  for (const [id, entry] of Object.entries(entries)) {
    if (entry.kind === "node") {
      const props = migratedWrites(
        entry.props,
        rulesOf(entry.definitionId),
        library.definitions.get(entry.definitionId as LibraryDefinitionId)
          ?.defaults.sharesColor === true,
      );
      let overridesChanged = false;
      const descendantOverrides = entry.descendantOverrides.map((override) => {
        if (override.kind === "replace" || !override.props) return override;
        const target = override.address.templatePath.at(-1);
        const template =
          typeof target === "string" && target.startsWith("lib:template:")
            ? library.templates.get(target as LibraryTemplateId)
            : undefined;
        const patched = migratedWrites(
          override.props,
          rulesOf(template?.definitionId),
          template?.props.sharesColor === true,
        );
        if (!patched) return override;
        overridesChanged = true;
        return { ...override, props: patched };
      });
      if (!props && !overridesChanged) continue;
      entries[id] = {
        ...entry,
        ...(props ? { props } : {}),
        ...(overridesChanged ? { descendantOverrides } : {}),
      };
      changed = true;
    } else if (entry.kind === "definitionOverride") {
      const defaults = migratedWrites(entry.defaults, rulesOf(entry.targetId));
      if (!defaults) continue;
      entries[id] = { ...entry, defaults };
      changed = true;
    }
  }
  return changed;
}

const COLUMN_WIDTH_KEYS = ["width", "minWidth", "maxWidth"] as const;

/**
 * ADR-257 로드 시 1회 전환 (사용자 결정 2 — 2026-10-10): a table Column's Styles width · min · max
 * is its S2 width prop now (the column's track in every row), a Cell's Styles width has no effect
 * (the cell is its column's grid area) and is dropped, and a numeric-string width becomes its
 * number (RAC's static width parse throws on one). Type judged by the library definition name
 * only, as `migrateCatalogEntriesS2` — and, as there, a changed entry is a new object in its slot.
 * A written prop wins over the Styles value.
 */
export function migrateCatalogTableColumns(
  entries: Record<string, CatalogEntry>,
  library: CatalogLibrary,
): boolean {
  const nameOf = (definitionId: DefinitionId) =>
    definitionId.startsWith("lib:definition:")
      ? library.definitions.get(definitionId as LibraryDefinitionId)?.name
      : undefined;
  let anyChanged = false;
  for (const [id, entry] of Object.entries(entries)) {
    if (entry.kind !== "node") continue;
    const name = nameOf(entry.definitionId);
    if (name !== "Column" && name !== "Cell") continue;
    let changed = false;
    const props: MutablePropWrites = { ...entry.props };
    const sizing: Record<string, unknown> = { ...entry.sizing };
    const visual: Record<string, unknown> = { ...entry.visual };
    if (name === "Column")
      for (const key of [...COLUMN_WIDTH_KEYS, "defaultWidth"] as const) {
        const write = props[key];
        if (
          write?.kind === "set" &&
          typeof write.value === "string" &&
          /^\d+(\.\d+)?$/.test(write.value)
        ) {
          props[key] = { kind: "set", value: Number(write.value) };
          changed = true;
        }
      }
    for (const key of COLUMN_WIDTH_KEYS) {
      const fromSizing = sizing[key] as
        { kind?: string; value?: unknown } | undefined;
      const fromVisual = visual[key] as
        { kind?: string; value?: unknown } | undefined;
      if (!fromSizing && !fromVisual) continue;
      delete sizing[key];
      delete visual[key];
      changed = true;
      if (name !== "Column" || props[key]) continue;
      const raw =
        fromSizing?.kind === "set"
          ? fromSizing.value
          : fromVisual?.kind === "set"
            ? fromVisual.value
            : undefined;
      const value =
        typeof raw === "string" && /^\d+(\.\d+)?px$/.test(raw)
          ? Number.parseFloat(raw)
          : raw;
      if (catalogColumnSizeFits(value, key !== "width"))
        props[key] = { kind: "set", value: value as AuthoredValue };
    }
    if (!changed) continue;
    entries[id] = { ...entry, props, sizing, visual } as CatalogEntry;
    anyChanged = true;
  }
  return anyChanged;
}

/**
 * 쓸 때 거부 (불변식 탐색 F3 — 사용자 결정 2026-12-02 「쓸 때 거부」): a committed entry must be a
 * fixed point of the load migrations above. A value one of them rewrites (TextField `type:
 * number`, a toggle's old `variant`, a Cell's Styles width, a Column's Styles width …) would show
 * in the session and change on the next load — the transaction refuses it instead. Returns
 * whether the load would rewrite `entry`.
 */
export function catalogEntryLoadRewrites(
  entry: CatalogEntry,
  library: CatalogLibrary,
): boolean {
  if (entry.kind === "node") {
    const widths = (scope: object) =>
      COLUMN_WIDTH_KEYS.some((key) => Object.hasOwn(scope, key));
    if (
      !Object.keys(entry.props).length &&
      !entry.descendantOverrides.length &&
      !widths(entry.sizing) &&
      !widths(entry.visual)
    )
      return false;
  } else if (entry.kind !== "definitionOverride") return false;
  const entries: Record<string, CatalogEntry> = { [entry.id]: entry };
  const s2 = migrateCatalogEntriesS2(entries, library);
  return migrateCatalogTableColumns(entries, library) || s2;
}

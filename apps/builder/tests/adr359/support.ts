import { catalogCreationEditFields } from "@/builder/catalogRuntime/creationContract";
import { getPaletteItems } from "@/builder/panels/components/paletteItems";
import type {
  AuthoredValue,
  NodeEntry,
  NodeId,
  WriteValue,
} from "../../../../packages/shared/src/catalog/document/types";

export const set = <T extends AuthoredValue>(value: T) => ({
  kind: "set" as const,
  value,
});

export const same = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);

export const countBy = <T>(items: readonly T[], of: (item: T) => string) => {
  const out: Record<string, number> = {};
  for (const item of items) out[of(item)] = (out[of(item)] ?? 0) + 1;
  return Object.fromEntries(
    Object.entries(out).sort(([a], [b]) => a.localeCompare(b)),
  );
};

/** The palette's types: an item stands for the component it makes. */
export const paletteTypes = () => [
  ...new Set(
    getPaletteItems()
      .filter((item) => !item.libraryOnly && !item.layoutOnly)
      .map((item) => item.componentType ?? item.type),
  ),
];

/** The semantic fields an item is made with: shown in the panel, or (`hidden`) kept from it. */
export const creationFields = (type: string, hidden = false) =>
  catalogCreationEditFields(type).filter(
    (field) => field.origin === "semantic" && !!field.editorHidden === hidden,
  );

export const nodeEntry = (
  id: string,
  definitionId: string,
  rest: {
    children?: readonly string[];
    props?: Record<string, AuthoredValue>;
    showWhen?: unknown;
    stateRules?: unknown;
    visual?: Record<string, WriteValue<AuthoredValue>>;
  } = {},
) =>
  ({
    kind: "node",
    id: `project:node:${id}` as NodeId,
    definitionId,
    children: (rest.children ?? []).map((child) => `project:node:${child}`),
    props: Object.fromEntries(
      Object.entries(rest.props ?? {}).map(([key, value]) => [key, set(value)]),
    ),
    visual: rest.visual ?? {},
    sizing: {},
    descendantOverrides: [],
    ...(rest.showWhen ? { showWhen: rest.showWhen } : {}),
    ...(rest.stateRules ? { stateRules: rest.stateRules } : {}),
  }) as unknown as NodeEntry;

const DAY = "2026-02-10";
const CONDITION = {
  id: "one",
  op: "equals",
  fields: [["data:field:label"]],
  value: "ok",
};
const QUERY = { id: "q", op: "and", items: [CONDITION] };
/** One value that is not the resting one, by the field's kind. */
const OF_KIND: Readonly<Record<string, unknown>> = {
  binding: { collectionId: "data:collection:trial", fieldMap: {} },
  "string-array": ["trial"],
  "selection-keys": ["sample"],
  "selection-value": "sample",
  icon: "star",
  date: DAY,
  time: "10:10",
  "date-range": { start: DAY, end: "2026-02-12" },
  "date-list": DAY,
  "calendar-duration": { months: 2 },
  "filter-query": QUERY,
  "filter-presets": [{ id: "p", name: "Trial", query: QUERY }],
  "number-format": { style: "percent" },
  "validation-rules": [
    {
      id: "v",
      when: { ...CONDITION, fields: [["data:field:$value"]] },
      message: "Trial",
    },
  ],
  "unavailable-dates": { weekdays: [0, 6] },
  "rac-color": "#1247bb",
  color: "#1247bb",
};
const OF_KEY: Readonly<Record<string, unknown>> = {
  locale: "de-DE",
  timeZone: "Asia/Seoul",
  href: "https://example.org/",
  name: "field",
  interval: 2400,
  snapPoints: ["30%", "80%"],
  retryDelays: ["200", "500"],
  acceptedFileTypes: "image/png",
  defaultPage: 2,
  endpoint: "trial",
  form: "trial-form",
};
const OF_FIELD: Readonly<Record<string, unknown>> = {
  "Chart.layers": [],
  "Chart.tooltipFields": [],
  "Chart.dataAsset": `asset:sha256-${"a".repeat(64)}`,
  "Avatar.size": 16,
  "AvatarGroup.size": 16,
  "LabeledValue.formatOptions": { style: "percent" },
  "ActionBar.selectedItemCount": 2,
  "SelectBoxGroup.autoFocus": true,
  "RangeSlider.value": { start: 20, end: 70 },
  "ColorArea.xChannel": "red",
  "ColorArea.yChannel": "green",
  "ColorSlider.colorSpace": "hsl",
  "ColorSlider.defaultValue": "hsl(120, 80%, 45%)",
  "Gantt.hiddenFeatures": ["grid", "today"],
};

export type CreationField = ReturnType<typeof creationFields>[number];

/** A value a user could give the field, other than the one it rests at. */
export function sampleValue(type: string, field: CreationField): AuthoredValue {
  const { key, kind, currentValue: resting } = field;
  const choices = field.options?.map((option) => option.value);
  const value =
    OF_FIELD[`${type}.${key}`] ??
    choices?.find((choice) => choice !== resting) ??
    choices?.[0] ??
    OF_KEY[key] ??
    (kind === "items-manager"
      ? [field.itemsManager?.defaultItem]
      : kind === "boolean"
        ? resting !== true
        : kind === "number"
          ? resting === 3
            ? 2
            : 3
          : OF_KIND[kind]) ??
    "trial";
  return value as AuthoredValue;
}

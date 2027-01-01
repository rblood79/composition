import { describe, expect, it } from "vitest";
import { CHART_TYPES } from "@composition/rendering";
import {
  chartActiveForm,
  chartRoleDef,
} from "../../../../../../../../../packages/rendering/src/chart/roles";
import { PRIMITIVE_BINDINGS } from "../../../../../../../../../packages/shared/src/catalog/bindings/primitiveBindingTable";
import {
  dateAxisRoleAccepts,
  dateAxisRolesOf,
  isDateAxisComponent,
} from "../../../../../../../../../packages/shared/src/collections/dateAxisRoles";
import { SAMPLE_CHART_TABLES } from "../chartTables";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_MODELS } from "../models";
import {
  SAMPLE_INDUSTRIES,
  type SampleField,
  type SampleModel,
  type SamplePath,
} from "../types";
import { SAMPLE_USES, sampleUseNames, sampleUsesOf } from "../uses";

/** ADR-355 G5 — the declared connections (breakdown §8), by the definitions alone. */
const fieldOf = (name: string): SampleField | undefined => {
  const [table, key] = name.slice(1).split(".") as [string, string];
  return [
    SAMPLE_CONCEPTS,
    ...SAMPLE_MODELS,
    ...Object.values(SAMPLE_CHART_TABLES),
  ]
    .map(
      (one) =>
        one.tables[table]?.fields[key] ??
        (one as Partial<SampleModel>).sharedFields?.[table]?.[key],
    )
    .find(Boolean);
};
const paths = SAMPLE_USES.flatMap((use) =>
  [
    ...Object.entries(use.roles ?? {}),
    ...Object.entries(use.template ?? {}).flatMap(([part, names]) =>
      [names].flat().map((name) => [part, name] as [string, SamplePath]),
    ),
    ...Object.entries(use.lists ?? {}).flatMap(([role, list]) =>
      list.map((path) => [role, path] as [string, SamplePath]),
    ),
  ].map(([role, path]) => ({
    use,
    role,
    at: `${use.component} ${use.charts?.[0] ?? ""} ${use.table} ${role}`,
    path: (typeof path === "string" ? [path] : path) as readonly string[],
  })),
);
/** Bindable parts and fields that show no list of their own (breakdown §16 Phase 5-B says why). */
const NOT_OFFERED = [
  "Breadcrumb",
  "ListBoxSection",
  "MenuSection",
  "GridListSection",
  "SelectBox",
  "ListBoxItem",
  "Tag",
  "GridListItem",
  "CascaderItem",
  // (The days that cannot be picked.)
  "DateField",
  "Calendar",
  "RangeCalendar",
  "DatePicker",
  "DateRangePicker",
  // (It needs a field element for each of the table's.)
  "Form",
];

describe("ADR-355 — declared connections", () => {
  it("name fields that are there, of the use's own table, one reference away at most", () => {
    for (const name of SAMPLE_USES.flatMap(sampleUseNames))
      if (name.includes("."))
        expect([name, !!fieldOf(name)]).toEqual([name, true]);
    for (const { use, at, path } of paths) {
      expect([at, path[0]!.startsWith(`${use.table}.`)]).toEqual([at, true]);
      if (path.length === 1) continue;
      const reference = fieldOf(path[0]!)?.reference;
      const target = fieldOf(path[1]!)!;
      // (`referenceCells.ts` — what a row holds of its reference's target.)
      expect([
        at,
        path[1]!.split(".")[0],
        !!target.reference || !!target.rollup || !!target.limitPart,
        path[1] === reference?.keyField,
      ]).toEqual([at, reference?.collectionId, false, false]);
    }
    expect(paths.length).toBeGreaterThan(150);
  });

  it.each(SAMPLE_INDUSTRIES)(
    "%s: every kind of Chart has a table",
    (industry) => {
      expect(
        CHART_TYPES.filter(
          (type) => !sampleUsesOf(industry, "Chart", type).length,
        ),
      ).toEqual([]);
    },
  );

  it.each(SAMPLE_INDUSTRIES)(
    "%s: every component that lists data has a table",
    (industry) => {
      const bindable = Object.entries(PRIMITIVE_BINDINGS).flatMap(
        ([type, one]) =>
          (one.props.accepts as Record<string, { kind?: string }>).dataBinding
            ?.kind === "binding"
            ? [type]
            : [],
      );
      expect(bindable.length).toBeGreaterThan(30);
      expect(
        bindable
          .filter(
            (type) => type !== "Chart" && !sampleUsesOf(industry, type).length,
          )
          .sort(),
      ).toEqual([...NOT_OFFERED].sort());
    },
  );

  it("a component is offered a table once", () => {
    for (const component of new Set(SAMPLE_USES.map((use) => use.component)))
      for (const type of component === "Chart" ? CHART_TYPES : [undefined])
        for (const industry of SAMPLE_INDUSTRIES) {
          const tables = sampleUsesOf(industry, component, type).map(
            (use) => use.table,
          );
          expect([component, type, new Set(tables).size]).toEqual([
            component,
            type,
            tables.length,
          ]);
        }
  });

  it("a Chart is given every role its kind needs, each of its type", () => {
    for (const use of SAMPLE_USES)
      for (const chartType of use.charts ?? []) {
        const form = chartActiveForm({
          chartType,
          dataMode: use.props?.dataMode as never,
        });
        for (const { role, required, accepts } of form.roles) {
          const given = use.roles?.[role] ?? use.lists?.[role]?.[0];
          const at = `${chartType} ${use.table} ${role}`;
          if (required) expect([at, given !== undefined]).toEqual([at, true]);
          if (!given) continue;
          const type = fieldOf([given].flat().at(-1)!)!.type;
          const wants = accepts ?? chartRoleDef(role)!.accepts;
          expect([
            at,
            wants === "any" ||
              (wants === "number" || wants === "date"
                ? type === wants
                : type !== "number"),
          ]).toEqual([at, true]);
        }
      }
  });

  it("a date axis is given roles it reads, each of its type; a Timeline's color says progress", () => {
    let seen = 0;
    for (const { use, role, at, path } of paths) {
      if (!isDateAxisComponent(use.component) || role === "description")
        continue;
      if (role === "parentId" || use.template?.title === path[0]) continue;
      const field = fieldOf(path[0]!)!;
      seen += 1;
      expect([
        at,
        dateAxisRolesOf(use.component).includes(role as never),
        dateAxisRoleAccepts(role as never, field.type, !!field.options),
      ]).toEqual([at, true, true]);
      if (use.component === "Timeline" && role === "color")
        expect(
          (field.options as readonly { value: string }[]).map(
            (option) => option.value,
          ),
        ).toEqual(["completed", "current", "upcoming"]);
    }
    expect(seen).toBeGreaterThan(50);
  });

  it("every choice a schedule is colored by has a color or a grade", () => {
    let seen = 0;
    for (const { use, role, at, path } of paths) {
      if (
        role !== "color" ||
        !["EventCalendar", "Gantt"].includes(use.component)
      )
        continue;
      const options = fieldOf(path[0]!)!.options as readonly {
        value: string;
        tone?: string;
        color?: string;
      }[];
      seen += 1;
      expect([
        at,
        options.filter(({ tone, color }) => !tone && !color),
      ]).toEqual([at, []]);
    }
    expect(seen).toBeGreaterThan(9);
  });
});

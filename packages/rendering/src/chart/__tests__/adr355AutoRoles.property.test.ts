import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CHART_ROLE_DEFS,
  chartActiveForm,
  chartRoleDef,
  reconcileChartRoles,
  resolveChartRoleDefaults,
  type ChartSourceColumn,
} from "../roles";
import { CHART_TYPES } from "../types";

/**
 * ADR-355 Decision 12 (breakdown §10) — which columns a connected Chart takes by itself. What has to
 * hold, whatever the kind · the table · the roles an author wrote:
 *
 *  C1 a column to be left alone (`auto: "avoid"` — a key, an identifier) is read only where an author
 *     wrote it, also when it is called as a role's default column
 *  C2 a role an author wrote stays where the table has that column in the type the role takes
 *  C3 of the columns a role takes, the one declared to go first is chosen; between equals the table's
 *     order
 *  C4 the same table connected again changes nothing
 *
 * Over: every kind · up to eight columns — their type, how they are declared (not at all · a rank ·
 * left alone), called as a role's default column or not, with an id or not · roles written or not.
 */
const DEFAULTS = [
  ...new Set(CHART_ROLE_DEFS.flatMap((def) => def.defaultField ?? [])),
];
const columns = fc.uniqueArray(
  fc.record({
    key: fc.constantFrom("id", "name", "code", "amount", "rate", ...DEFAULTS),
    type: fc.constantFrom(
      "number" as const,
      "string" as const,
      "date" as const,
    ),
    auto: fc.constantFrom(undefined, 0, 1, 2, "avoid" as const),
    hasId: fc.boolean(),
  }),
  { selector: (column) => column.key, minLength: 1, maxLength: 8 },
);
type Drawn = typeof columns extends fc.Arbitrary<infer T> ? T : never;
const sourceOf = (drawn: Drawn): ChartSourceColumn[] =>
  drawn.map(({ key, type, auto, hasId }) => ({
    key,
    type,
    ...(auto !== undefined ? { auto } : {}),
    ...(hasId ? { id: `f-${key}` } : {}),
  }));
/** A row as the Chart reads it: by the key, and by `#id` where the column has one. */
const rowOf = (source: readonly ChartSourceColumn[]) =>
  Object.fromEntries(
    source.flatMap((column) => {
      const value =
        column.type === "number"
          ? 1
          : column.type === "date"
            ? "2027-01-01"
            : "a";
      return [
        [column.key, value],
        ...(column.id ? [[`#${column.id}`, value]] : []),
      ];
    }),
  );
const isLeft = (column: ChartSourceColumn) =>
  column.auto === "avoid" || (column.auto === undefined && column.key === "id");
const refsOf = (value: unknown) =>
  (Array.isArray(value) ? value : [value]).filter(
    (ref): ref is string => typeof ref === "string" && ref !== "",
  );

describe("ADR-355 — the columns a Chart takes by itself", () => {
  it("C1 ~ C4 for every kind", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...CHART_TYPES),
        columns,
        fc.array(fc.tuple(fc.nat(9), fc.nat(9)), { maxLength: 2 }),
        (chartType, drawn, written) => {
          const source = sourceOf(drawn);
          const authored: Record<string, unknown> = {};
          const roles = chartActiveForm({ chartType } as never).roles;
          for (const [role, column] of written) {
            const { role: key } = roles[role % roles.length]!;
            const own = source[column % source.length]!;
            const ref = own.id ? `#${own.id}` : own.key;
            authored[key] = chartRoleDef(key)?.kind === "fields" ? [ref] : ref;
          }
          const props = { chartType, ...authored };
          const patch = reconcileChartRoles({ props, columns: source });
          const next = { ...props, ...patch };
          for (const key of Object.keys(next))
            if (next[key as never] === undefined) delete next[key as never];
          const byRef = (ref: string) =>
            source.find((column) =>
              ref.startsWith("#")
                ? `#${column.id}` === ref
                : column.key === ref,
            );
          const drawnProps = resolveChartRoleDefaults(next as never, [
            rowOf(source),
          ]) as Record<string, unknown>;
          for (const { role } of chartActiveForm(next as never).roles) {
            // C1
            // (A stored `#id` is read by the document's field index: here by what is stored.)
            for (const ref of [
              ...refsOf(drawnProps[role]),
              ...refsOf(next[role as never]),
            ]) {
              const column = byRef(ref);
              if (column && isLeft(column))
                expect(refsOf(authored[role])).toContain(ref);
            }
            // C2
            const own = refsOf(authored[role]);
            if (own.length && !(role in patch))
              expect(refsOf(next[role as never])).toEqual(own);
          }
          // C4
          expect(reconcileChartRoles({ props: next, columns: source })).toEqual(
            {},
          );
        },
      ),
      { numRuns: 3_000 },
    );
  });

  const number = (key: string, auto?: ChartSourceColumn["auto"]) =>
    ({ key, type: "number", ...(auto !== undefined ? { auto } : {}) }) as const;
  const text = (key: string, auto?: ChartSourceColumn["auto"]) =>
    ({ key, type: "string", ...(auto !== undefined ? { auto } : {}) }) as const;
  const bar = { chartType: "bar" } as const;

  it("C3 the one declared to go first, then the table's order", () => {
    expect(
      reconcileChartRoles({
        props: bar,
        columns: [
          text("memo", 2),
          text("state", 0),
          text("kind", 0),
          number("rate", 1),
          number("amount", 0),
        ],
      }),
    ).toEqual({ dimension: "state", metric: "amount" });
  });

  it("a key called as the default column is not read, with or without another number", () => {
    const table = [text("category", 0), number("value", "avoid")];
    expect(
      reconcileChartRoles({
        props: bar,
        columns: [...table, number("amount")],
      }),
    ).toEqual({ metric: "amount" });
    // (Left empty the default name would read the key: the role is let go.)
    expect(reconcileChartRoles({ props: bar, columns: table })).toEqual({
      metric: "",
    });
    expect(
      reconcileChartRoles({
        props: { ...bar, metric: "value" },
        columns: table,
      }),
    ).toEqual({});
  });

  it("a scatter: a key called as the default X does not decide the scale", () => {
    expect(
      reconcileChartRoles({
        props: { chartType: "scatter" },
        columns: [
          number("category", "avoid"),
          { key: "day", type: "date" },
          number("amount"),
        ],
      }),
    ).toEqual({ dimensionScale: "time", dimension: "day", metric: "amount" });
  });

  it("a path takes two at most — the choices and the title before the rest", () => {
    const props = { chartType: "treemap" } as const;
    expect(
      reconcileChartRoles({
        props,
        columns: [
          text("memo", 2),
          text("state", 0),
          text("name", 1),
          text("kind", 0),
          number("amount"),
        ],
      }).pathFields,
    ).toEqual(["state", "kind"]);
    expect(
      reconcileChartRoles({
        props,
        columns: [text("a", 2), text("b", 2), text("c", 2), number("amount")],
      }).pathFields,
    ).toEqual(["a", "b"]);
  });
});

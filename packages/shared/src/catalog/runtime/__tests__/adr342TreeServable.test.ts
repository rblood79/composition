import { describe, expect, it } from "vitest";
import {
  catalogTableSliceServable,
  type CatalogTableRowService,
} from "../tableStateQuery";

/**
 * ADR-342 §4.4 — 계층 조각의 판정. 줄마다 결과를 손으로 적은 표 (세션 · 패널 · Do 가 같은 답).
 */
const hierarchy = {
  parentField: "assemblyParentId",
  hasChildrenField: true,
  keysUnique: true,
};

const bodyService = (
  extra: Partial<CatalogTableRowService["format"]> = {},
  tree: Partial<NonNullable<CatalogTableRowService["hierarchy"]>> = {},
): CatalogTableRowService => ({
  remote: true,
  format: { kind: "body", childRows: true, ...extra },
  hierarchy: { ...hierarchy, ...tree },
});

const suffixService = (
  extra: Partial<CatalogTableRowService["format"]> = {},
  tree: Partial<NonNullable<CatalogTableRowService["hierarchy"]>> = {},
): CatalogTableRowService => ({
  remote: true,
  format: {
    kind: "suffix",
    childParentParams: { assemblyParentId: "assemblyParent" },
    ...extra,
  },
  hierarchy: { ...hierarchy, ...tree },
});

const judge = (service: CatalogTableRowService) =>
  catalogTableSliceServable(service, "tree");

describe("ADR-342 §4.4 tree slice judgment", () => {
  it("a collection whose rows are all here runs the tree here", () => {
    expect(judge({ remote: false })).toEqual({ accepts: "whole" });
  });

  it("body · suffix · template with the declarations → the server runs it", () => {
    expect(judge(bodyService())).toEqual({ accepts: "whole" });
    expect(judge(suffixService())).toEqual({ accepts: "whole" });
    expect(
      judge({
        remote: true,
        format: { kind: "suffix", childTemplateField: "assemblyParentId" },
        hierarchy: { ...hierarchy, readsParentKeyTemplate: true },
      }),
    ).toEqual({ accepts: "whole" });
  });

  it("no query format (a plain endpoint) → loaded whole, as before (HC5)", () => {
    expect(judge({ remote: true, hierarchy: { ...hierarchy } })).toEqual({
      accepts: "loaded",
      reason: "treeIndex",
    });
  });

  it("a nested `children` hierarchy → loaded whole, as before", () => {
    expect(
      judge(bodyService({}, { parentField: undefined, nested: true })),
    ).toEqual({ accepts: "loaded", reason: "treeIndex" });
  });

  it("no child declaration for the format → loaded whole, as before", () => {
    expect(
      judge({
        remote: true,
        format: { kind: "suffix" },
        hierarchy: { ...hierarchy },
      }),
    ).toEqual({ accepts: "loaded", reason: "treeIndex" });
  });

  it("a hierarchy the endpoint does not map → loaded whole, treeHierarchyUnmapped", () => {
    expect(
      judge(suffixService({}, { parentField: "locationParentId" })),
    ).toEqual({ accepts: "loaded", reason: "treeHierarchyUnmapped" });
    expect(
      judge({
        remote: true,
        format: { kind: "suffix", childTemplateField: "assemblyParentId" },
        hierarchy: {
          ...hierarchy,
          parentField: "locationParentId",
          readsParentKeyTemplate: true,
        },
      }),
    ).toEqual({ accepts: "loaded", reason: "treeHierarchyUnmapped" });
  });

  it("two mapped hierarchies need a top request that differs per hierarchy", () => {
    const two = {
      childParentParams: {
        assemblyParentId: "assemblyParent",
        locationParentId: "locationParent",
      },
    };
    // neither childTopParam nor childTopValue → both unmapped
    expect(judge(suffixService(two))).toEqual({
      accepts: "loaded",
      reason: "treeHierarchyUnmapped",
    });
    // a single value for both → the same top request → unmapped
    expect(
      judge(
        suffixService({
          ...two,
          childTopParam: { name: "level", value: "top" },
        }),
      ),
    ).toEqual({ accepts: "loaded", reason: "treeHierarchyUnmapped" });
    // a value per hierarchy → served
    expect(
      judge(
        suffixService({
          ...two,
          childTopParam: {
            name: "level",
            value: {
              assemblyParentId: "assemblyTop",
              locationParentId: "locationTop",
            },
          },
        }),
      ),
    ).toEqual({ accepts: "whole" });
    // childTopValue → the parent parameter carries it, hierarchies differ by parameter
    expect(judge(suffixService({ ...two, childTopValue: "root" }))).toEqual({
      accepts: "whole",
    });
  });

  it("no child-presence role or no keysUnique → loaded whole, treeNoChildFlag", () => {
    expect(judge(bodyService({}, { hasChildrenField: false }))).toEqual({
      accepts: "loaded",
      reason: "treeNoChildFlag",
    });
    expect(judge(bodyService({}, { keysUnique: false }))).toEqual({
      accepts: "loaded",
      reason: "treeNoChildFlag",
    });
  });

  it("a computed parent field → loaded whole, treeComputed", () => {
    expect(judge(bodyService({}, { parentComputed: true }))).toEqual({
      accepts: "loaded",
      reason: "treeComputed",
    });
  });

  it("an authored condition without treeFilter → loaded whole, treeNoFilter", () => {
    expect(judge(bodyService({}, { viewHasConditions: true }))).toEqual({
      accepts: "loaded",
      reason: "treeNoFilter",
    });
  });

  it("a totals row → loaded whole, treeNoTotals; a grouped view skips the tree lines", () => {
    expect(judge(bodyService({}, { totalsRow: true }))).toEqual({
      accepts: "loaded",
      reason: "treeNoTotals",
    });
    expect(judge(bodyService({}, { grouped: true }))).toEqual({
      accepts: "loaded",
      reason: "treeIndex",
    });
  });

  it("an endpoint reading {{ parentKey }} without childTemplateField → refused, whatever the view", () => {
    expect(
      judge({
        remote: true,
        hierarchy: { ...hierarchy, readsParentKeyTemplate: true },
      }),
    ).toEqual({ accepts: "none", reason: "treeTemplateUndeclared" });
    // …even over a format that would otherwise serve it
    expect(
      judge({
        ...suffixService({}, { readsParentKeyTemplate: true }),
      }),
    ).toEqual({ accepts: "none", reason: "treeTemplateUndeclared" });
    // a nested-children Table has no parent role → not this line
    expect(
      judge({
        remote: true,
        hierarchy: {
          nested: true,
          readsParentKeyTemplate: true,
        },
      }),
    ).toEqual({ accepts: "loaded", reason: "treeIndex" });
  });

  it("a Table that reads no hierarchy facts keeps the old answer (no `hierarchy` given)", () => {
    expect(judge({ remote: true, format: { kind: "body" } })).toEqual({
      accepts: "loaded",
      reason: "treeIndex",
    });
  });

  it("a tree the server answers by parent takes no search · column filter (treeNoFilter); others keep the old answer", () => {
    const served = bodyService();
    expect(catalogTableSliceServable(served, "search")).toEqual({
      accepts: "none",
      reason: "treeNoFilter",
    });
    expect(
      catalogTableSliceServable(served, { filter: "equals" as never }),
    ).toEqual({ accepts: "none", reason: "treeNoFilter" });
    // the sort is the server's (siblings in its order): still carried
    expect(catalogTableSliceServable(served, "sort")).toEqual({
      accepts: "whole",
    });
    // a tree the rows of which load whole · a flat Table: as before
    expect(
      catalogTableSliceServable(
        bodyService({}, { hasChildrenField: false }),
        "search",
      ),
    ).toEqual({ accepts: "whole" });
    expect(
      catalogTableSliceServable(
        { remote: true, format: { kind: "body" } },
        "search",
      ),
    ).toEqual({ accepts: "whole" });
  });

  it("another binding reads the same collection → loaded whole (treeSharedCollection): one request cannot be both the top level and every row", () => {
    expect(judge(bodyService({}, { sharedCollection: true }))).toEqual({
      accepts: "loaded",
      reason: "treeSharedCollection",
    });
  });

  it("childTopParam wins over childTopValue — a single childTopParam value for two hierarchies is the same top request", () => {
    const two = {
      childParentParams: {
        assemblyParentId: "assemblyParent",
        locationParentId: "locationParent",
      },
      childTopParam: { name: "level", value: "top" },
      childTopValue: "root",
    };
    expect(judge(suffixService(two))).toEqual({
      accepts: "loaded",
      reason: "treeHierarchyUnmapped",
    });
  });
});

/**
 * ADR-342 Phase 4 (§4.2 · §4.3 · §4.4) — the lines a condition · a totals row · a grouping · a unit
 * pair add. Hand-written: the judgment's answer per line.
 */
describe("ADR-342 Phase 4 judgment lines", () => {
  const sum = { fn: "sum", tree: "leaves" as const };
  it("treeFilter: a condition in the view (and a search · a column filter) rides the level requests", () => {
    const declared = bodyService({ treeFilter: true });
    const withCondition = { viewHasConditions: true };
    expect(judge(bodyService({ treeFilter: true }, withCondition))).toEqual({
      accepts: "whole",
    });
    expect(
      catalogTableSliceServable(
        { ...declared, hierarchy: { ...hierarchy } },
        "search",
      ),
    ).toEqual({ accepts: "whole" });
    expect(
      catalogTableSliceServable(
        { ...declared, hierarchy: { ...hierarchy } },
        { filter: "equals" },
      ),
    ).toEqual({ accepts: "whole" });
    // (Not declared: the same view loads whole, a search is refused — the old answers.)
    expect(judge(bodyService({}, withCondition))).toEqual({
      accepts: "loaded",
      reason: "treeNoFilter",
    });
    expect(catalogTableSliceServable(bodyService({}), "search")).toEqual({
      accepts: "none",
      reason: "treeNoFilter",
    });
  });

  it("totals: a scoped aggregate needs treeAggregates (and group queries) — else the rows load whole", () => {
    expect(
      catalogTableSliceServable(
        bodyService({ groupRows: true, treeAggregates: true }),
        "totals",
        [sum],
      ),
    ).toEqual({ accepts: "whole" });
    expect(
      catalogTableSliceServable(bodyService({ groupRows: true }), "totals", [
        sum,
      ]),
    ).toEqual({ accepts: "loaded", reason: "treeNoTotals" });
    // (A group query the endpoint does not answer at all: the rows' pages split the totals.)
    expect(
      catalogTableSliceServable(
        bodyService({ treeAggregates: true }),
        "totals",
        [sum],
      ),
    ).toEqual({ accepts: "loaded", reason: "rowsSplit" });
  });

  it("totals: the response's own totals row (totalsPath) is the server's, any format", () => {
    expect(
      catalogTableSliceServable(
        { ...suffixService(), totalsPath: true },
        "totals",
        [sum],
      ),
    ).toEqual({ accepts: "whole" });
    // (The tree line reads the totals row: served → the tree is answered by parent.)
    expect(
      judge(suffixService({}, { totalsRow: true, totalsServed: true })),
    ).toEqual({ accepts: "whole" });
    expect(judge(suffixService({}, { totalsRow: true }))).toEqual({
      accepts: "loaded",
      reason: "treeNoTotals",
    });
  });

  it("grouping: a hierarchy's group sums need treeAggregates (decision 11) — else treeNoGroupScope", () => {
    expect(
      catalogTableSliceServable(
        bodyService({ groupRows: true, treeAggregates: true }),
        "grouping",
        [sum],
      ),
    ).toEqual({ accepts: "whole" });
    expect(
      catalogTableSliceServable(bodyService({ groupRows: true }), "grouping", [
        sum,
      ]),
    ).toEqual({ accepts: "loaded", reason: "treeNoGroupScope" });
  });

  it("a unit pair: the companions need unitStates (decision 15) — else unitNoAggregates; a totalsPath totals skips the rule", () => {
    const pair = { fn: "sum", unit: true as const };
    expect(
      catalogTableSliceServable(
        {
          remote: true,
          format: { kind: "body", groupRows: true, unitStates: true },
        },
        "totals",
        [pair],
      ),
    ).toEqual({ accepts: "whole" });
    expect(
      catalogTableSliceServable(
        { remote: true, format: { kind: "body", groupRows: true } },
        "totals",
        [pair],
      ),
    ).toEqual({ accepts: "loaded", reason: "unitNoAggregates" });
    // (The scope rule is the one above it: a scoped aggregate over a pair reads treeNoGroupScope first.)
    expect(
      catalogTableSliceServable(bodyService({ groupRows: true }), "grouping", [
        { fn: "sum", tree: "leaves", unit: true },
      ]),
    ).toEqual({ accepts: "loaded", reason: "treeNoGroupScope" });
    expect(
      catalogTableSliceServable(
        { remote: true, totalsPath: true, format: { kind: "suffix" } },
        "totals",
        [pair],
      ),
    ).toEqual({ accepts: "whole" });
  });
});

// 재현 전용. 저장소 루트에서 pnpm -F @composition/rendering exec tsx "$PWD/docs/explanation/research/data-ontology-2026-12/probe.mjs"
import assert from "node:assert/strict";
import { boundHierarchy } from "../../../../packages/shared/src/collections/hierarchy.ts";
import {
  catalogBoundRows,
  catalogMissingTargets,
} from "../../../../packages/shared/src/catalog/runtime/dataBinding.ts";
import { derivedFieldProblem } from "../../../../packages/shared/src/collections/derivedField.ts";
import { limitLevelOptions } from "../../../../packages/shared/src/collections/limitLevel.ts";
import {
  fieldAggregateRefusal,
  unitStateOf,
} from "../../../../packages/shared/src/collections/fieldMeaning.ts";
import { normalizeRows } from "../../../../packages/shared/src/collections/intake/normalizeRows.ts";
import { validateCatalogEntry } from "../../../../packages/shared/src/catalog/document/validation.ts";

const field = (key, type = "string", extra = {}) => ({
  id: key,
  key,
  type,
  ...extra,
});
const ref = (key, collectionId, keyField = "id") =>
  field(key, "reference", { reference: { collectionId, keyField } });
const parentField = (collectionId, hasChildren) =>
  field("parent", "string", {
    reference: {
      collectionId,
      keyField: "id",
      hierarchy: {
        name: "parent",
        kind: "containment",
        ...(hasChildren ? { hasChildren } : {}),
      },
    },
  });
const source = (id, schema, mockData, extra = {}) => ({
  id,
  name: id,
  schema,
  keyField: "id",
  useMockData: true,
  mockData,
  ...extra,
});
const part = (key, which) =>
  field(key, which === "level" ? "string" : "number", {
    limitPart: { of: "qty", part: which },
    ...(which === "level" ? { options: limitLevelOptions() } : {}),
  });
function read(sources, collectionId, binding = {}, slices = undefined) {
  // 이 스크립트는 노드를 생성하지 않으므로 ADR-351의 바인딩 조건을 직접 확인한다.
  if (slices?.tree) {
    const table = sources.find((item) => item.id === collectionId);
    const hierarchy = boundHierarchy(table.schema, binding.fieldMap);
    assert.ok(hierarchy, "계층은 표의 부모 필드에 선언해야 합니다.");
    assert.equal(binding.fieldMap.hasChildren, undefined);
    if (slices.tree.served) assert.equal(hierarchy.childFlag?.key, "hasKids");
  }
  for (const {
    id,
    name,
    keyField,
    schema,
    mockData,
    useMockData,
    periods,
  } of sources) {
    validateCatalogEntry({
      id: "data:collection:" + id,
      kind: "collection",
      name,
      keyField,
      schema,
      mockData,
      useMockData,
      ...(periods ? { periods } : {}),
    });
  }
  const issue = derivedFieldProblem(sources);
  if (issue) throw new Error(JSON.stringify(issue));
  const output = catalogBoundRows(
    { collectionId, fieldMap: {}, ...binding },
    sources,
    "items",
    100,
    0,
    slices,
  );
  if (!output) throw new Error(collectionId);
  return output;
}
function units(otherUnit, block = false, duplicates = false) {
  const parents = [
    { id: "W1", code: "A" },
    { id: "W2", code: duplicates ? "A" : "B" },
  ];
  const rows = [
    { id: "r1", warehouse: "A", qty: 2, measure: "kg" },
    { id: "r2", warehouse: "A", qty: 3, measure: otherUnit },
  ];
  const qty = field("qty", "number", {
    unit: { fieldId: "measure" },
    ...(block ? { aggregate: "none" } : {}),
  });
  const warehouse = source(
    "warehouses",
    [
      field("id"),
      field("code"),
      field("total", "number", {
        rollup: {
          from: { collectionId: "items", field: "warehouse" },
          fn: "sum",
          field: "qty",
        },
      }),
    ],
    parents,
  );
  const items = source(
    "items",
    [
      field("id"),
      ref("warehouse", "warehouses", "code"),
      qty,
      field("measure"),
    ],
    rows,
  );
  const sources = [warehouse, items];
  const refusal = fieldAggregateRefusal(
    qty,
    "sum",
    unitStateOf(qty, items.schema, rows),
  );
  return {
    refusal: refusal ?? null,
    totals: read(sources, "warehouses").map((row) => row.values.total),
    ...(duplicates
      ? {
          forward: read(sources, "items").map(
            (row) => row.values["warehouse.id"],
          ),
          missing: catalogMissingTargets(items, sources).targets,
          keyDuplicate: normalizeRows(parents, warehouse.schema, "json", {
            keyField: "id",
          }).report.keyDuplicate,
          codeAsExplicitKey: normalizeRows(parents, warehouse.schema, "json", {
            keyField: "code",
          }).report.keyDuplicate,
        }
      : {}),
  };
}
function thresholds(mode) {
  const policies = [{ id: "P", warn: 80 }];
  const warehouse = source(
    "store",
    [
      field("id"),
      ref("policy", "policies"),
      field("qty", "number", {
        limit: { max: 100, warn: { at: ["policy", "warn"] } },
      }),
      part("level", "level"),
      part("left", "remaining"),
    ],
    [{ id: "A", qty: 90, policy: "P" }],
  );
  const api = source("policies", [field("id"), field("warn", "number")], [], {
    useMockData: false,
    status: mode === "loading" ? "loading" : "success",
    ...(mode === "loading"
      ? {}
      : { runtimeData: mode === "missing" ? [] : policies }),
    ...(mode === "partial"
      ? { referenceRows: { rows: policies, partial: true } }
      : {}),
  });
  const { level, left } = read([warehouse, api], "store")[0].values;
  return { level, left };
}
function dimension(unit) {
  const store = source(
    "store",
    [
      field("id"),
      field("capacity", "number", { unit: { text: unit } }),
      field("qty", "number", {
        unit: { text: "kg" },
        limit: { max: ["capacity"] },
      }),
      part("level", "level"),
      part("left", "remaining"),
    ],
    [{ id: "A", qty: 90, capacity: 100 }],
  );
  const { level, left } = read([store], "store")[0].values;
  return { level, left };
}
const binding = {
  fieldMap: {
    parentId: "data:field:parent",
    value: "data:field:id",
  },
};
function lazy(served, conflict = false) {
  const top = { id: "W", parent: null, hasKids: true, qty: 85 };
  const child = {
    id: "S",
    parent: "W",
    hasKids: false,
    qty: 85,
    ...(conflict ? { level: "action", left: 8, countPackages: 9 } : {}),
  };
  const locations = source(
    "locations",
    [
      field("id"),
      parentField("locations", "hasKids"),
      field("hasKids", "boolean"),
      field("qty", "number", {
        limit: { max: 100, warn: { at: 80, as: "percent" } },
      }),
      part("left", "remaining"),
      part("level", "level"),
      field("countPackages", "number", {
        rollup: {
          from: { collectionId: "packages", field: "loc" },
          fn: "count",
        },
      }),
    ],
    [],
    {
      useMockData: false,
      runtimeData: served ? [top] : [top, child],
      status: "success",
    },
  );
  const packs = source(
    "packages",
    [field("id"), ref("loc", "locations")],
    [
      { id: "1", loc: "W" },
      { id: "2", loc: "S" },
      { id: "3", loc: "S" },
    ],
  );
  const slices = {
    tree: {
      expanded: "all",
      ...(served ? { served: { children: new Map([["W", [child]]]) } } : {}),
    },
  };
  const query = {
    queries: [],
    values: {},
    names: [],
    served: { complete: true, total: 1, state: true },
  };
  const output = read(
    [locations, packs],
    "locations",
    { ...binding, ...(served ? { query } : {}) },
    slices,
  );
  const summary = ({ values: v }) => [
    v.id,
    v.qty,
    v.left,
    v.level,
    v.countPackages,
  ];
  return [summary(output[0]), summary(output[0].children[0])];
}
function hierarchy(cycle, reverse) {
  const rows = [
    { id: "A", parent: cycle ? "B" : null, qty: 2 },
    { id: "B", parent: "A", qty: 7 },
  ];
  const store = source(
    "tree",
    [field("id"), parentField("tree"), field("qty", "number")],
    reverse ? rows.reverse() : rows,
  );
  const out = read(
    [store],
    "tree",
    { fieldMap: { parentId: "data:field:parent" } },
    {
      tree: { expanded: "all" },
      totals: [{ key: "qty", fn: "sum", tree: "leaves" }],
    },
  );
  return out.totals.qty;
}
function filtered(variant, target) {
  const store = source(
    "tree",
    [field("id"), parentField("tree"), field("qty", "number")],
    [
      { id: "A", parent: null, qty: 85 },
      { id: "B", parent: "A", qty: 7 },
    ],
  );
  const where = {
    id: "w",
    op: "and",
    items: [
      { id: "c", fields: [["data:field:id"]], op: "equals", value: target },
    ],
  };
  const query = { queries: [{ where }], values: {}, names: [] };
  const out = read(
    [store],
    "tree",
    {
      fieldMap: { parentId: "data:field:parent" },
      ...(variant === "view" ? { query } : {}),
    },
    {
      tree: { expanded: "all" },
      totals: [{ key: "qty", fn: "sum", tree: "leaves" }],
      ...(variant === "table" ? { where } : {}),
    },
  );
  const flat = (rows) =>
    rows.flatMap((row) => [row.values.id, ...flat(row.children ?? [])]);
  return { ids: flat(out), total: out.totals.qty };
}
function atDate(day, clock, align = false) {
  const store = source(
    "store",
    [
      field("id"),
      field("n", "number", {
        rollup: {
          from: { collectionId: "leases", field: "storeId" },
          fn: "count",
          period: "valid",
          ...(align ? { asOf: day } : {}),
        },
      }),
    ],
    [{ id: "A" }],
  );
  const leases = source(
    "leases",
    [
      field("id"),
      ref("storeId", "store"),
      field("from", "date"),
      field("to", "date"),
    ],
    [{ id: "L", storeId: "A", from: "2026-01-01", to: "2026-07-01" }],
    { periods: [{ id: "valid", start: "from", end: "to" }] },
  );
  const now = Date.parse(clock + "T03:00:00Z");
  const context = { now, values: { "!var.asof": day }, names: ["asof"] };
  const where = {
    id: "w",
    op: "and",
    items: [
      {
        id: "c",
        fields: [],
        period: "valid",
        op: "validAt",
        value: "!var.asof",
      },
    ],
  };
  const list = read([store, leases], "leases", {
    query: { ...context, queries: [{ where }] },
  }).length;
  const count = read([store, leases], "store", {
    query: { ...context, queries: [] },
  })[0].values.n;
  return { list, count };
}
const march = "2026-03-01",
  dec = "2026-12-14";
const report = {
  whereOnlyParent: {
    view: filtered("view", "A"),
    table: filtered("table", "A"),
  },
  whereOnlyChild: {
    view: filtered("view", "B"),
    table: filtered("table", "B"),
  },
  suppliedValues: { full: lazy(false, true), lazy: lazy(true, true) },
  relatedSum: {
    same: units("kg"),
    mixed: units("L"),
    missing: units(""),
    blocked: units("kg", true),
  },
  referenceKeyDuplicate: units("kg", false, true),
  limit: Object.fromEntries(
    ["complete", "missing", "loading", "partial"].map((mode) => [
      mode,
      thresholds(mode),
    ]),
  ),
  comparison: {
    kg: dimension("kg"),
    litre: (() => {
      try {
        return dimension("L");
      } catch (error) {
        const issue = JSON.parse(error.message);
        if (issue.code !== "LIMIT_UNIT_MISMATCH") throw error;
        return { rejected: issue.code };
      }
    })(),
  },
  child: { full: lazy(false), lazy: lazy(true) },
  leaves: {
    valid: [hierarchy(false, false), hierarchy(false, true)],
    cycle: [hierarchy(true, false), hierarchy(true, true)],
  },
  asOf: {
    march: atDate(march, march),
    dec: atDate(dec, dec),
    selectedMarch: atDate(march, dec),
    alignedMarch: atDate(march, dec, true),
  },
};
console.log(
  JSON.stringify(
    report,
    (_key, value) => (value === undefined ? "(undefined)" : value),
    2,
  ),
);

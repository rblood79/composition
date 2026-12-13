import { describe, expect, it } from "vitest";
import type { ViewRunField } from "../evaluate";
import {
  serializeViewQueries,
  type EndpointQuerySerialization,
  type SerializedChildrenOf,
} from "../serialize";

/**
 * ADR-342 Decision 4 (breakdown §4.1) — a hierarchy's request. Every expected request is written
 * by hand from the table in §4.1: `body.childrenOf { field, parent | levels }`, the `suffix`
 * parent · top · whole-tree parameters. A hierarchy the endpoint does not declare is not asked.
 */
const SCHEMA: ViewRunField[] = [
  { id: "f-id", key: "partId", type: "number" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-asm", key: "assemblyParentId", type: "number" },
  { id: "f-loc", key: "locationParentId", type: "number" },
];
const run = (
  format: EndpointQuerySerialization,
  childrenOf: SerializedChildrenOf,
  cursor?: string,
) =>
  serializeViewQueries(
    format,
    {
      queries: [],
      schema: SCHEMA,
      resolve: (value) => ({ value }),
    },
    format.kind === "body" ? "POST" : "GET",
    cursor ? { cursor } : undefined,
    { childrenOf },
  );

describe("ADR-342 §4.1 — body `childrenOf`", () => {
  const body: EndpointQuerySerialization = { kind: "body", childRows: true };
  it("the top level is `parent: null`; a row's children carry its key by the key field's type (a number)", () => {
    expect(
      run(body, { field: "assemblyParentId", parent: null, keyField: "partId" })
        .body,
    ).toMatchObject({
      childrenOf: { field: "assemblyParentId", parent: null },
    });
    const children = run(body, {
      field: "assemblyParentId",
      parent: "5",
      keyField: "partId",
    });
    // (5 the number — a text `"5"` would be another row to a typed server.)
    expect(children.body).toMatchObject({
      childrenOf: { field: "assemblyParentId", parent: 5 },
    });
    expect(children.warnings).toEqual([]);
  });
  it("the same row P asked through the other hierarchy is another request (`field`)", () => {
    const asm = run(body, {
      field: "assemblyParentId",
      parent: "7",
      keyField: "partId",
    }).body;
    const loc = run(body, {
      field: "locationParentId",
      parent: "7",
      keyField: "partId",
    }).body;
    expect(asm).not.toEqual(loc);
    expect(loc).toMatchObject({
      childrenOf: { field: "locationParentId", parent: 7 },
    });
  });
  it("every level at once: `levels: all`, no where · sort of the view", () => {
    const whole = run(
      { kind: "body", wholeTree: true },
      { field: "assemblyParentId", levels: "all" },
    );
    expect(whole.body).toMatchObject({
      childrenOf: { field: "assemblyParentId", levels: "all" },
    });
    expect(whole.body).not.toHaveProperty("where");
  });
  it("an endpoint that does not declare it is not asked (warning, the rows are read whole)", () => {
    const undeclared = run(
      { kind: "body" },
      { field: "assemblyParentId", parent: null },
    );
    expect(undeclared.warnings).toEqual([{ code: "CHILDREN_OF" }]);
    expect(undeclared.load).toBe("all");
    expect(undeclared.body).toBeUndefined();
    // (`wholeTree` does not declare the parent form, nor `childRows` the whole-tree form.)
    expect(
      run(
        { kind: "body", wholeTree: true },
        { field: "assemblyParentId", parent: null },
      ).warnings,
    ).toEqual([{ code: "CHILDREN_OF" }]);
    expect(
      run(body, { field: "assemblyParentId", levels: "all" }).warnings,
    ).toEqual([{ code: "CHILDREN_OF" }]);
  });
});

describe("ADR-342 §4.1 — suffix parameters", () => {
  const suffix: EndpointQuerySerialization = {
    kind: "suffix",
    suffixes: {},
    pageParam: "page",
    limitParam: "size",
    pageBase: 0,
    pageSize: 50,
    childParentParams: {
      assemblyParentId: "assemblyParent",
      locationParentId: "locationParent",
    },
    childTopParam: {
      name: "level",
      value: {
        assemblyParentId: "assemblyTop",
        locationParentId: "locationTop",
      },
    },
  };
  it("the top level: `childTopParam` by hierarchy, no parent parameter", () => {
    expect(
      run(suffix, { field: "assemblyParentId", parent: null }).params,
    ).toEqual([
      ["level", "assemblyTop"],
      ["page", "0"],
      ["size", "50"],
    ]);
    expect(
      run(suffix, { field: "locationParentId", parent: null }).params,
    ).toEqual([
      ["level", "locationTop"],
      ["page", "0"],
      ["size", "50"],
    ]);
  });
  it("a row's children: that hierarchy's parent parameter — the same P, another name", () => {
    expect(
      run(suffix, {
        field: "assemblyParentId",
        parent: "7",
        keyField: "partId",
      }).params,
    ).toEqual([
      ["assemblyParent", "7"],
      ["page", "0"],
      ["size", "50"],
    ]);
    expect(
      run(suffix, {
        field: "locationParentId",
        parent: "7",
        keyField: "partId",
      }).params[0],
    ).toEqual(["locationParent", "7"]);
  });
  it("`childTopValue` (the older form): the top level is the parent parameter with the reserved value", () => {
    const { childTopParam: _top, ...reserved } = suffix;
    expect(
      run(
        { ...reserved, childTopValue: "root" },
        { field: "assemblyParentId", parent: null },
      ).params[0],
    ).toEqual(["assemblyParent", "root"]);
    // (Neither: the top level's request has no parent parameter at all.)
    expect(
      run(reserved, { field: "assemblyParentId", parent: null }).params,
    ).toEqual([
      ["page", "0"],
      ["size", "50"],
    ]);
  });
  it("a hierarchy with no mapping is not asked (request 0, the rows are read whole)", () => {
    const unmapped = run(
      { ...suffix, childParentParams: { assemblyParentId: "assemblyParent" } },
      { field: "locationParentId", parent: "7", keyField: "partId" },
    );
    expect(unmapped.warnings).toEqual([{ code: "CHILDREN_OF" }]);
    expect(unmapped.load).toBe("all");
    // (A `childTopParam` value map without that hierarchy: not asked either.)
    expect(
      run(
        {
          ...suffix,
          childTopParam: { name: "level", value: { other: "x" } },
        },
        { field: "assemblyParentId", parent: null },
      ).warnings,
    ).toEqual([{ code: "CHILDREN_OF" }]);
  });
  it("every level at once: `wholeTreeParam` (+ value, default `true`)", () => {
    expect(
      run(
        { ...suffix, wholeTreeParam: "allLevels" },
        { field: "assemblyParentId", levels: "all" },
      ).params,
    ).toEqual([
      ["allLevels", "true"],
      ["page", "0"],
      ["size", "50"],
    ]);
    expect(
      run(
        { ...suffix, wholeTreeParam: "mode", wholeTreeValue: "flat" },
        { field: "assemblyParentId", levels: "all" },
      ).params[0],
    ).toEqual(["mode", "flat"]);
    expect(
      run(suffix, { field: "assemblyParentId", levels: "all" }).warnings,
    ).toEqual([{ code: "CHILDREN_OF" }]);
  });
});

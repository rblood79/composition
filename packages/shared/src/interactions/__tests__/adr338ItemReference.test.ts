import { describe, expect, it } from "vitest";
import { resolveRuleValue, type RuleItemReferences } from "../valueRef";

/**
 * ADR-338 Decision 5 (G3) — a rule's item path reads past a reference field to the target row; what
 * it gives whole (an item · its child rows) is the stored object itself.
 */
const TEAM = { code: "a", name: "Alpha" };
const references: RuleItemReferences = {
  childrenKey: "kids",
  targetOf: (field) =>
    field === "team"
      ? {
          over: false,
          matchOf: (value) =>
            value === "a"
              ? { kind: "row", row: TEAM }
              : value === "twin"
                ? { kind: "ambiguous", rows: 2 }
                : { kind: "missing" },
        }
      : field === "page"
        ? {
            over: true,
            matchOf: () => ({ kind: "row", row: { name: "Home" } }),
          }
        : undefined,
};
const kids = [{ id: "2", team: "a" }, { id: "3" }];
const one = { id: "1", team: "a", kids, address: { team: "a" } };
const two = { id: "4", team: "gone" };
const read = (value: string, items: unknown[], single = false) =>
  resolveRuleValue(value, {
    event: { key: "1", keys: new Set(["1", "4"]), team: { name: "event" } },
    itemsOf: () => items,
    itemReferences: references,
    singleSelection: single,
    readVariable: () => ({ value: { team: "a" } }),
  });

describe("ADR-338 — `!item` past a reference", () => {
  it("one item · several items in their order, a missing target empty", () => {
    expect(read("!item.key.team.name", [one])).toEqual({
      ok: true,
      value: "Alpha",
    });
    expect(read("!item.keys.team.name", [two, one])).toEqual({
      ok: true,
      value: [undefined, "Alpha"],
    });
    expect(read("!item.key.team", [one])).toEqual({ ok: true, value: "a" });
  });

  it("the item and its child rows are the stored objects — no cell, the same identity", () => {
    const item = read("!item.key", [one]);
    expect(item.ok && item.value).toBe(one);
    const children = read("!item.key.kids", [one]);
    expect(children.ok && children.value).toBe(kids);
    const many = read("!item.keys.kids", [one, two]);
    expect(many.ok && (many.value as unknown[])[0]).toBe(kids);
    expect(Object.keys(one)).toEqual(["id", "team", "kids", "address"]);
    expect(read("!item.key.kids.team.name", [one])).toEqual({
      ok: true,
      value: ["Alpha", undefined],
    });
  });

  it("the row's own flat value first (an empty one too) — a page's is the page's", () => {
    expect(
      read("!item.key.team.name", [{ team: "a", "team.name": "" }]),
    ).toEqual({ ok: true, value: "" });
    expect(
      read("!item.key.page.name", [{ page: "p", "page.name": "Own" }]),
    ).toEqual({ ok: true, value: "Home" });
  });

  it("only an item's own fields: a nested object, an event and a variable read as before", () => {
    expect(read("!item.key.address.team.name", [one])).toEqual({
      ok: true,
      value: undefined,
    });
    expect(read("!event.team.name", [])).toEqual({ ok: true, value: "event" });
    expect(read("!var.v.team.name", [])).toEqual({
      ok: true,
      value: undefined,
    });
  });
});

describe("ADR-347 Decision 2 — `!item` past a key more than one target row holds", () => {
  it("stops the Do with the key, not the first row's value", () => {
    expect(read("!item.key.team.name", [{ id: "1", team: "twin" }])).toEqual({
      ok: false,
      reason: "여러 행이 가진 key: twin",
    });
    // (The reference's own value is the item's field — no target is read.)
    expect(read("!item.key.team", [{ id: "1", team: "twin" }])).toEqual({
      ok: true,
      value: "twin",
    });
  });
});

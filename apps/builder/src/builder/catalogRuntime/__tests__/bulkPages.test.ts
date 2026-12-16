import { expect, it } from "vitest";
import { catalogPageDropCommand } from "../pageTree";
import { catalogRouteFollowEdit } from "../pageSettings";
import type {
  PageEntry,
  EntryId,
  CatalogReader,
} from "../../../../../../packages/shared/src/catalog/document/types";

const key = (i: number): EntryId<"page"> => `project:page:${i}`;
const pages = Array.from({ length: 120 }, (_, i): PageEntry => ({
  kind: "page",
  id: key(i),
  name: "Page " + i,
  children: [],
  route: i === 0 ? "/" : i === 1 ? "/docs" : i === 2 ? "/guide" : "/guide/" + i,
  ...(i > 1 ? { parentId: key(i === 2 ? 1 : 2) } : {}),
}));
it("plans and validates a subtree route update without scanning all pages for each route", () => {
  let reads = 0;
  const counted = pages.map((p) => ({
    ...p,
    get id() {
      reads++;
      return p.id;
    },
  }));
  const edit = catalogRouteFollowEdit(counted, [key(2)]);
  if (!edit || !("command" in edit)) throw Error("Expected a route update");
  expect(reads).toBeLessThan(pages.length * 20);
  const entries = new Map<string, unknown>(pages.map((p) => [p.id, p]));
  const projectId = "project:project:test";
  entries.set(projectId, {
    kind: "project",
    id: projectId,
    pageIds: pages.map((p) => p.id),
  });
  let lookups = 0;
  const reader = {
    projectId,
    getEntry(id: string) {
      lookups++;
      return entries.get(id);
    },
  } as unknown as CatalogReader;
  const plan = edit.command(reader);
  expect(plan.ops).toHaveLength(pages.length - 2);
  expect(lookups).toBeLessThan(pages.length * 6);
  entries.set(key(1), { ...pages[1], route: "/docs/guide/22" });
  expect(() => edit.command(reader)).toThrow(
    expect.objectContaining({ code: "ROUTE_TAKEN" }),
  );
});
it("checks each ancestor chain once for a multi-page drop", () => {
  let reads = 0;
  const counted = pages.map((p) => ({
    ...p,
    get parentId() {
      reads++;
      return p.parentId;
    },
  }));
  const plan = catalogPageDropCommand(
    counted,
    pages.slice(4, 65).map((p) => p.id),
    key(1),
    "on",
  );
  expect(plan).toBeDefined();
  expect(reads).toBeLessThan(pages.length * 10);
});

it("visits each subtree once when siblings move together", () => {
  let reads = 0;
  const siblings = pages.slice(2).map((p, i) => ({
    ...p,
    route: "/old/" + i,
    parentId: key(1),
    get id() {
      reads++;
      return p.id;
    },
  }));
  const edit = catalogRouteFollowEdit(
    [...pages.slice(0, 2), ...siblings],
    siblings.map((p) => p.id),
  );
  expect(edit).toHaveProperty("command");
  expect(reads).toBeLessThan(pages.length * 20);
});

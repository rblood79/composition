import { describe, expect, it, vi } from "vitest";
import { commitScheduleWrite } from "../scheduleEditing";

/** The rows a schedule's write is judged against: every one that is here, wherever it is held. */
type Row = Record<string, unknown> & { subs?: Row[] };
const row = (
  id: string,
  start: string,
  end: string | null,
  more = {},
): Row => ({
  id,
  who: "E-1",
  start,
  end,
  ...more,
});
const top = row("top", "2026-11-02", "2026-11-04", {
  subs: [
    row("sub", "2026-11-10", "2026-11-12"),
    row("milestone", "2026-11-20", null, { who: "E-2" }),
  ],
});
/** A row only a view's own answer has (`viewLists`). */
const served = row("served", "2026-12-01", "2026-12-03");

function write(storeKey: string, fields: Row | object, shown: string[] = []) {
  const held = new Map<string, Row>(
    [top, ...top.subs!, served].map((one) => [one.id as string, one]),
  );
  const updateMany = vi.fn(() => ({ ok: true, written: [], skipped: {} }));
  const onRefused = vi.fn();
  const { ok } = commitScheduleWrite(
    {
      collections: [
        {
          id: "jobs",
          keyField: "f-id",
          periods: [{ id: "span", start: "f-start", end: "f-end" }],
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-start", key: "start", type: "date" },
            { id: "f-end", key: "end", type: "date", required: true },
            {
              id: "f-who",
              key: "who",
              type: "reference",
              reference: {
                collectionId: "people",
                keyField: "p-id",
                constraints: { noOverlap: "span" },
              },
            },
          ],
        },
      ],
      collectionItems: () => [top],
      itemByStoreKey: (_: string, key: string) => held.get(key),
      updateMany,
      append: vi.fn(),
    } as never,
    "jobs",
    { kind: "update", storeKey, fields: fields as Row },
    { timeZone: "UTC", children: "subs", shown, onRefused },
  );
  expect(updateMany).toHaveBeenCalledTimes(ok ? 1 : 0);
  return ok ? "ok" : onRefused.mock.calls[0]![0].code;
}

describe("the rows a schedule's write is judged against", () => {
  it.each<[string, string, object, string[], string]>([
    [
      "a nested row into its parent",
      "sub",
      { start: "2026-11-03" },
      [],
      "overlap",
    ],
    [
      "a top row into a nested one",
      "top",
      { end: "2026-11-11" },
      [],
      "overlap",
    ],
    ["a nested row within its own", "sub", { end: "2026-11-11" }, [], "ok"],
    [
      "a nested row's empty end stays",
      "milestone",
      { start: "2026-11-21", end: null },
      [],
      "ok",
    ],
    [
      "a view's row into a collection's",
      "served",
      { start: "2026-11-03" },
      ["served"],
      "overlap",
    ],
    [
      "into a view's row",
      "top",
      { end: "2026-12-02" },
      ["top", "served"],
      "overlap",
    ],
    [
      "a view's row within its own",
      "served",
      { end: "2026-12-02" },
      ["served"],
      "ok",
    ],
  ])("%s", (_, key, fields, shown, expected) => {
    expect(write(key, fields, shown)).toBe(expected);
  });
});

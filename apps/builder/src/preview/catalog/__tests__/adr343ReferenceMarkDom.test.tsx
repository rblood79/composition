import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-343 Decision 8 — the running screen's 「참고」 mark, through the real Preview DOM: a value worked
 * out here (a limit part) on rows an API filled marks its Table column header; the same field on
 * sample rows does not. The Column keeps its key (no React key warning, the header still renders).
 */
afterEach(() => {
  vi.restoreAllMocks();
});
const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-qty", key: "type", type: "number", limit: { max: 100 } },
  {
    id: "f-ratio",
    key: "status",
    type: "number",
    limitPart: { of: "f-qty", part: "ratio" },
  },
];
const ROWS = [
  { id: "u1", name: "Ann", type: 50 },
  { id: "u2", name: "Bo", type: 80 },
];

async function headers(
  api: boolean,
): Promise<{ text: string; errors: string[] }> {
  const errors: string[] = [];
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation((...args) => {
    errors.push(args.map(String).join(" "));
  });
  const h = await openAdr280Preview(["Table"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "users",
          name: "Users",
          schema: SCHEMA,
          ...(api
            ? { useMockData: false, runtimeData: ROWS }
            : { useMockData: true, mockData: ROWS }),
        },
      ],
      variables: [],
      apiEndpoints: [],
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: h.ids[0] as NodeId }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "users",
        name: "Users",
      })!,
    ),
  );
  h.flush();
  await settle();
  const text = [...h.view.container.querySelectorAll("[role=columnheader]")]
    .map((el) => el.textContent?.trim() ?? "")
    .join("|");
  return { text, errors };
}

describe("ADR-343 Decision 8 — the 「참고」 mark in a Preview Table header", () => {
  it("rows an API filled: the limit-part column's header carries the mark", async () => {
    const { text, errors } = await headers(true);
    expect(text).toMatch(/Status.*ref\./i);
    // (Header by header: Name · Type carry none, only the derived column does.)
    expect(text.split("|")).toEqual(["Name", "Type", "Status ref."]);
    expect(errors.filter((line) => /key/i.test(line))).toEqual([]);
  });
  it("sample rows: no mark", async () => {
    const { text } = await headers(false);
    expect(text).toMatch(/Status/);
    expect(text).not.toMatch(/ref\./i);
  });
});

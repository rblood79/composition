import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { setRowDisplay } from "../../../../../../packages/shared/src/catalog/commands/rowDisplay";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * A virtual Table whose cells get another minimum (density) is drawn by a new `Virtualizer`: RAC's `Layout`
 * keeps the row heights it has, and a row never shrinks by measuring (every cell takes the row's height).
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

describe("a virtual Table's row floor", () => {
  it("another density remounts the Virtualizer; an unrelated edit does not", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = await openAdr280Preview(["Table"]);
    act(() => {
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        collections: [
          {
            id: "users",
            name: "Users",
            schema: [{ id: "f-name", key: "name", type: "string" }],
            mockData: [{ id: "p1", name: "Bora" }],
            useMockData: true,
          },
        ],
        variables: [],
        apiEndpoints: [],
      } as never);
    });
    const id = h.ids[0] as NodeId;
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "users",
          name: "Users",
        })!,
      ),
    );
    h.workspace.execute(setRowDisplay(id, { mode: "virtual" }));
    const set = async (key: string, value: unknown) => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: { [key]: { kind: "set", value: value as string } },
        }),
      );
      h.flush();
      await settle();
    };
    await set("density", "spacious");
    const table = () => h.view.container.querySelector("[data-node-table]")!;
    await vi.waitFor(() =>
      expect(table().querySelector("[role]")).toBeTruthy(),
    );
    const drawn = table();
    await set("selectionMode", "multiple");
    expect(table()).toBe(drawn);
    await set("density", "compact");
    expect(table()).not.toBe(drawn);
    h.view.unmount();
  }, 120_000);
});

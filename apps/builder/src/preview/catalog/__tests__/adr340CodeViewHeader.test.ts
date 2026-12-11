// ADR-340 — a file holding an App header stays editable in the Code view: the header is written as its
// parts (it has no component of its own), and nothing in them refuses an edit elsewhere.
import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  APP_HEADER_NAVIGATION_DEFINITION_ID,
  APP_HEADER_SEARCH_DEFINITION_ID,
} from "../../../../../../packages/shared/src/catalog/document/appHeaderOrigins";
import { createCatalogStylesHost } from "../../../builder/panels/styles/catalog/catalogStylesHost";
import { BODY, openAdr296 } from "./support/adr296Harness";

describe("ADR-340 — App header in the Code view", () => {
  it.each([
    APP_HEADER_NAVIGATION_DEFINITION_ID,
    APP_HEADER_SEARCH_DEFINITION_ID,
  ])("%s: an <header>, and an unrelated edit applies", async (definitionId) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const harness = await openAdr296();
    const id = "project:node:header-1" as NodeId;
    harness.run(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id,
            definitionId,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [id],
        newId: harness.workspace.newId,
      }),
    );
    harness.add("Button", { label: "Before" });
    // A part shown on a phone only by the Visibility switches (`{ desktop: false, mobile: true }`).
    const menu = [...harness.workspace.root.canvasInputs.keys()].find(
      (record) =>
        record.includes("::") && record.endsWith("__phone-menu__trigger"),
    )!;
    harness.workspace.selectRecords([menu]);
    const host = createCatalogStylesHost(harness.workspace);
    host.setResponsiveVisibility("desktop", true);
    host.setResponsiveVisibility("desktop", false);
    host.setResponsiveVisibility("mobile", true);
    expect(JSON.stringify(harness.node(id))).toContain(
      '"visibility":{"desktop":false,"mobile":true}',
    );
    const code = harness.code();
    expect(code).toContain("<header");
    const header = JSON.stringify(harness.node(id));
    expect(harness.apply(code)).toMatchObject({ applied: true, count: 0 });
    const result = harness.apply(code.replace("Before", "After"));
    expect(result).toMatchObject({ applied: true, count: 1, rejected: [] });
    expect(JSON.stringify(harness.node(id))).toBe(header);
    expect(harness.code()).toContain("After");
    // A phone-only part switched on at every width keeps that switch through an Apply.
    host.setResponsiveVisibility("desktop", true);
    const switched = JSON.stringify(harness.node(id));
    expect(switched).toContain('"desktop":true');
    expect(harness.apply(harness.code())).toMatchObject({
      applied: true,
      count: 0,
    });
    expect(JSON.stringify(harness.node(id))).toBe(switched);
  });
});

import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { generateCodeView } from "../../../../../../packages/shared/src/codeView/generate";
import type { CodeViewCollection } from "../../../../../../packages/shared/src/codeView/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-335 Phase 1 (user answer 7(c) — the completeness table's 「Code 보기: 연결된 항목이 template 의
 * `date="2026-11-24"` · `status` 리터럴」): a bound Timeline's repeated item reads its row the way the
 * resolver draws it (`keyRowItem` — the date-axis roles `title` · `start` · `color` give the label ·
 * date · status), not the palette sample's literals.
 */
const HISTORY: CodeViewCollection & {
  mockData: readonly Record<string, unknown>[];
} = {
  id: "history",
  name: "history",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-step", key: "step", type: "string" },
    { id: "f-when", key: "when", type: "date" },
    { id: "f-state", key: "state", type: "string" },
  ],
  mockData: [
    { id: "h1", step: "Received", when: "2026-11-20", state: "completed" },
  ],
} as never;

async function boundTimeline(roles: Record<string, string>) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["Timeline"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [{ ...HISTORY, runtimeData: [], useMockData: true }],
      variables: [],
      apiEndpoints: [],
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: "project:node:timeline-0" as NodeId }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "history",
        name: "history",
        fieldMap: roles,
      })!,
    ),
  );
  return generateCodeView({
    reader: h.workspace.runtime.graph,
    pageId: "project:page:home" as never,
    collections: [HISTORY],
  }).code;
}

describe("ADR-335 — a bound Timeline's item in the Code view", () => {
  it("the date-axis roles: label · date · status read the row", async () => {
    const code = await boundTimeline({
      title: "f-step",
      start: "f-when",
      color: "f-state",
    });
    const item = code.match(/<TimelineItem[^>]*>/)?.[0] ?? "";
    // (The list takes the rows — RAC's collection shape, no `Collection` child.)
    expect(code).toMatch(/<Timeline [^>]*items=\{history\}[^>]*>/);
    expect(code).not.toContain("Collection");
    expect(item).toContain("label={item.step}");
    expect(item).toContain("date={item.when}");
    expect(item).toContain("status={item.state}");
    expect(code).not.toContain("2026-11-24");
    // (Its empty state is not a child of the list — no IllustratedMessage element or import.)
    expect(code).not.toContain("IllustratedMessage");
    expect(code).toContain(
      "import {Timeline, TimelineItem} from '@composition/components/Timeline';",
    );
  });
  it("no roles: no sample date (the rows draw none), the label the row's", async () => {
    const code = await boundTimeline({});
    const item = code.match(/<TimelineItem[^>]*>/)?.[0] ?? "";
    expect(item).not.toContain("date=");
    expect(code).not.toContain("2026-11-24");
  });
});

import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { generateCodeView } from "../../../../../../packages/shared/src/codeView/generate";
import type { CodeViewCollection } from "../../../../../../packages/shared/src/codeView/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-335 Phase 2 (user answer 7(c) — the completeness table's 「Code 보기: 연결된 일정이
 * `Collection` + `start` · `end` 리터럴」): a bound EventCalendar's repeated event reads its row the
 * way the resolver draws it (`applyCalendarRow` — the title, and the date-axis roles `start` · `end`
 * · `allDay` · `color` · `resource`), not the palette sample's dates.
 */
const MEETINGS: CodeViewCollection & {
  mockData: readonly Record<string, unknown>[];
} = {
  id: "meetings",
  name: "meetings",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-topic", key: "topic", type: "string" },
    { id: "f-from", key: "from", type: "date" },
    { id: "f-to", key: "to", type: "date" },
    { id: "f-whole", key: "whole", type: "boolean" },
    { id: "f-tone", key: "tone", type: "string" },
    { id: "f-room", key: "room", type: "string" },
  ],
  mockData: [
    {
      id: "m1",
      topic: "Review",
      from: "2026-11-24T09:00",
      to: "2026-11-24T10:00",
      whole: false,
      tone: "#e5484d",
      room: "A",
    },
  ],
} as never;

async function boundCalendar(roles: Record<string, string>) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["EventCalendar"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [{ ...MEETINGS, runtimeData: [], useMockData: true }],
      variables: [],
      apiEndpoints: [],
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: "project:node:eventcalendar-0" as NodeId }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "meetings",
        name: "meetings",
        fieldMap: roles,
      })!,
    ),
  );
  return generateCodeView({
    reader: h.workspace.runtime.graph,
    pageId: "project:page:home" as never,
    collections: [MEETINGS],
  }).code;
}

describe("ADR-335 — a bound EventCalendar's event in the Code view", () => {
  it("the date-axis roles: title · start · end · allDay · color · resource read the row", async () => {
    const code = await boundCalendar({
      value: "f-id",
      title: "f-topic",
      start: "f-from",
      end: "f-to",
      allDay: "f-whole",
      color: "f-tone",
      resource: "f-room",
    });
    const event = code.match(/<EventCalendarEvent[^>]*>/)?.[0] ?? "";
    expect(event).toContain("id={item.id}");
    expect(event).toContain("label={item.topic}");
    expect(event).toContain("start={item.from}");
    expect(event).toContain("end={item.to}");
    expect(event).toContain("allDay={item.whole}");
    expect(event).toContain("color={item.tone}");
    expect(event).toContain("resource={item.room}");
    // (The origin's sample event — its title · dates — is no row's.)
    expect(code).not.toContain("2026-11-23");
    expect(code).not.toContain("2026-11-25");
    expect(code).not.toContain("Project kickoff");
  });
  it("no date roles: no sample dates, the title the row's label", async () => {
    const code = await boundCalendar({ value: "f-id", label: "f-topic" });
    const event = code.match(/<EventCalendarEvent[^>]*>/)?.[0] ?? "";
    expect(event).toContain("label={item.topic}");
    expect(event).not.toMatch(/\b(start|end)=/);
    expect(code).not.toContain("2026-11-2");
  });
});

import { describe, expect, it } from "vitest";
import type { CalendarEventRow } from "../eventCalendarSource";
import {
  scheduleResourceNames,
  withShownResourceName,
} from "../scheduleEditing";

/** A calendar whose event items are bound, not itself: the rows drawn are all it knows of names. */
const row = (key: string, resource: string, resourceLabel?: string) =>
  ({
    key,
    label: key,
    start: "2026-11-23",
    resource,
    resourceLabel,
  }) as CalendarEventRow;
const rows = [
  row("a", "E-1", "Mina"),
  row("b", "E-2", "Joon"),
  row("c", "E-3"),
];

describe("resource names without a bound calendar", () => {
  it("an event moved to another resource takes that one's name, never the one it left", () => {
    expect(withShownResourceName(row("a", "E-2", "Mina"), rows)).toMatchObject({
      resource: "E-2",
      resourceLabel: "Joon",
    });
    expect(
      withShownResourceName(row("a", "E-3", "Mina"), rows).resourceLabel,
    ).toBeUndefined();
  });

  it("a name writes the value it names, any other text itself", () => {
    const names = scheduleResourceNames(undefined, undefined, rows);
    expect(names.nameOf("E-1")).toBe("Mina");
    expect(names.nameOf("E-3")).toBe("E-3");
    expect(names.valueOf("Joon")).toEqual({ value: "E-2" });
    expect(names.valueOf("Room 1")).toEqual({ value: "Room 1" });
  });
});

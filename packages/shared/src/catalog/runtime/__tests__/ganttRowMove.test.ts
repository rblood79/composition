import { describe, expect, it } from "vitest";
import { ganttDropMove, ganttRowTask } from "../ganttRowMove";

/** The sample Gantt: Planning (brief, scope) · Design (wire, visual) · Review. */
const trackOf = new Map([
  ["planning", { summary: true }],
  ["brief", { parentKey: "planning" }],
  ["scope", { parentKey: "planning" }],
  ["design", { summary: true }],
  ["wire", { parentKey: "design" }],
  ["visual", { parentKey: "design" }],
  ["review", {}],
]);

describe("ganttDropMove — a RAC drop target as the Table state's row move", () => {
  it("before · after a row: the row lands beside it (Planning below Design)", () => {
    expect(ganttDropMove(trackOf, "planning", "design", "after")).toEqual({
      key: "planning",
      before: "design",
      after: true,
    });
    expect(ganttDropMove(trackOf, "visual", "wire", "before")).toEqual({
      key: "visual",
      before: "wire",
    });
  });

  it("on a group: last among its rows (Project brief into Design)", () => {
    expect(ganttDropMove(trackOf, "brief", "design", "on")).toEqual({
      key: "brief",
      before: "design",
      into: true,
    });
  });

  it("no move: on a row that is not a group, onto itself, into its own subtree, an unknown row", () => {
    expect(ganttDropMove(trackOf, "brief", "review", "on")).toBeUndefined();
    expect(ganttDropMove(trackOf, "design", "design", "after")).toBeUndefined();
    expect(ganttDropMove(trackOf, "design", "wire", "before")).toBeUndefined();
    expect(ganttDropMove(trackOf, "design", "visual", "on")).toBeUndefined();
    expect(ganttDropMove(trackOf, "gone", "design", "after")).toBeUndefined();
    expect(ganttDropMove(trackOf, "brief", "gone", "after")).toBeUndefined();
  });
});

describe("ganttRowTask — a RAC row key's task through a moving row window", () => {
  it("walks again on a key it has not seen and keeps the rows that left the window", () => {
    let window: [string, string][] = [
      ["row-0", "release"],
      ["row-1", "r0"],
    ];
    let walks = 0;
    const walk = (add: (rowKey: string, task: string) => void) => {
      walks++;
      for (const [rowKey, task] of window) add(rowKey, task);
    };
    const known = new Map<string, string>();
    expect(ganttRowTask(known, "row-0", walk)).toBe("release");
    expect(ganttRowTask(known, "row-1", walk)).toBe("r0");
    expect(walks).toBe(1);
    // A drag scrolls the window down: the dragged row leaves it, new rows come in.
    window = [
      ["row-60", "r59"],
      ["row-61", "r60"],
    ];
    expect(ganttRowTask(known, "row-61", walk)).toBe("r60");
    expect(ganttRowTask(known, "row-0", walk)).toBe("release");
    expect(ganttRowTask(known, "gone", walk)).toBeUndefined();
    expect(walks).toBe(3);
  });
});

import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  EntryId,
  InteractionEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import {
  catalogCodeView,
  catalogCodeViewCommand,
  catalogCodeViewInverse,
} from "../../../builder/catalogRuntime/codeView";
import {
  catalogCodeViewPlan,
  catalogCodeViewSession,
} from "../../../builder/catalogRuntime/codeViewEdit";
import { catalogPaletteInsertCommand } from "../../../builder/catalogRuntime/paletteInsert";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-334 Phase 5 (G5) — the palette's Gantt in Code view is `<Gantt>` imported from its own file
 * (Decision 6 · F8), the code reads back with no refusal and no command, and a Gantt When edited in
 * the code writes the rule's trigger (one Undo).
 */
const HOME = "project:page:home" as EntryId<"page">;
const BODY = "project:node:home-body" as NodeId;
const TASKS = {
  id: "project-tasks",
  name: "Tasks",
  schema: [
    { id: "key-field", key: "id", type: "string" },
    { id: "name-field", key: "name", type: "string" },
    { id: "begin-field", key: "begin", type: "date" },
    { id: "end-field", key: "end", type: "date" },
  ],
} as const;
const DATA = { collections: [TASKS as never], endpoints: [] };

afterEach(() => {
  vi.restoreAllMocks();
});

async function openGantt() {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview([]);
  const workspace = h.workspace;
  const host = {
    graph: workspace.runtime.graph,
    get records() {
      return workspace.root.domInputs;
    },
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (id: string) => workspace.itemOfRecord(id),
    pageContent: () => ({ kind: "node" as const, id: BODY }),
    newId: workspace.newId,
  };
  const gantt = workspace.execute(
    catalogPaletteInsertCommand(host, "Gantt", {})!,
  ).plan.selectAfter![0] as NodeId;
  act(() => {
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: gantt }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: TASKS.id,
          name: TASKS.name,
          fieldMap: {
            value: "key-field",
            start: "begin-field",
            end: "end-field",
            title: "name-field",
          },
        })!,
      ),
    );
    h.rule(gantt, "onScaleChange", { opcode: "toast", message: "scale" });
    // (Root props off their defaults — Decision 2: every Gantt prop is the root's.)
    h.declare(gantt, { defaultScale: "month", showWeekends: false });
  });
  const graph = () => workspace.runtime.graph;
  const result = () => catalogCodeView(graph(), HOME, DATA)!;
  return { ...h, gantt, graph, result };
}

describe("ADR-334 G5 — the Gantt in Code view", () => {
  it("is `<Gantt>` from its own file over the Toolbar and the Table (no Group)", async () => {
    const h = await openGantt();
    const code = h.result().code;
    expect(code).toMatch(
      /^import \{[^}]*\bGantt\b[^}]*\} from '@composition\/components\/Gantt';$/m,
    );
    const open = code.indexOf("<Gantt");
    const close = code.indexOf("</Gantt>");
    expect(open).toBeGreaterThan(-1);
    expect(close).toBeGreaterThan(open);
    const inside = code.slice(open, close);
    expect(inside).toContain("<Toolbar");
    expect(inside).toContain("<Table");
    expect(inside.indexOf("<Toolbar")).toBeLessThan(inside.indexOf("<Table"));
    // (The Gantt's When is on the Gantt — the root owns its state's events.)
    expect(code.slice(open, code.indexOf(">", open))).toContain(
      "onScaleChange=",
    );
    expect(code).not.toMatch(/<Group[\s>]/);
    // (The root's authored props are on `<Gantt …>`; the time axis Column keeps only its kind.)
    const tag = code.slice(open, code.indexOf("onScaleChange=", open));
    expect(tag).toContain('defaultScale="month"');
    expect(tag).toContain("showWeekends={false}");
    const axis = code.split("\n").find((line) => line.includes("columnKind="));
    expect(axis).toMatch(/<Column columnKind="timeline" key="timeline"/);
    expect(axis).not.toMatch(
      /axisScale|axisStart|axisEnd|axisZoom|showWeekends|showToday|timeZone|isReadOnly|scheduleMode|holidays/,
    );
    h.view.unmount();
  });

  it("writes no fixed runtime part — the task editor · the Add task form are the origin's (ADR-332)", async () => {
    const h = await openGantt();
    const code = h.result().code;
    // (The task editor the Gantt root opens: no `<Modal>` holding its buttons' slot after the Table.)
    expect(code).not.toContain('<Slot name="button-group/Buttons">');
    expect(
      code.slice(code.indexOf("</Table>"), code.indexOf("</Gantt>")),
    ).not.toContain("<Modal");
    // (The Add task dialog's form runs from the origin: the trigger and its Modal only — no Select
    //  origin's sample items in 「Parent task」.)
    expect(code).toContain('<ActionButton slot="addTask"');
    expect(code).toMatch(/<Modal isDismissable=\{true\} \/>/);
    for (const text of ["Aardvark", "Parent task", "<Form"])
      expect(code).not.toContain(text);
    expect(code).not.toMatch(/<Dialog[\s>]/);
    h.view.unmount();
  });

  it("reads back with no refusal and no command (strict: the same code)", async () => {
    const h = await openGantt();
    const session = catalogCodeViewSession(h.graph(), HOME, DATA)!;
    const code = session.baseline.code;
    const whole = [{ fromA: 0, toA: code.length, insert: code }];
    const plan = catalogCodeViewPlan({
      reader: h.graph().commandReader,
      session,
      edited: code,
      changes: whole,
      data: DATA,
      newId: h.workspace.newId,
    });
    expect(plan.rejected).toEqual([]);
    expect(plan.command).toBeUndefined();
    const strict = catalogCodeViewPlan({
      reader: h.graph().commandReader,
      session,
      edited: code,
      changes: whole,
      data: DATA,
      newId: h.workspace.newId,
      strict: true,
    });
    expect(strict.rejected).toEqual([]);
    if (strict.command) h.workspace.execute(strict.command);
    expect(catalogCodeViewSession(h.graph(), HOME, DATA)!.baseline.code).toBe(
      code,
    );
    h.view.unmount();
  });

  it("a Gantt When edited in the code writes the rule's trigger (one Undo)", async () => {
    const h = await openGantt();
    const before = h.result();
    const edited = before.code.replace("onScaleChange=", "onPeriodChange=");
    expect(edited).not.toBe(before.code);
    const inverse = catalogCodeViewInverse(before, edited);
    expect(inverse.rejected).toEqual([]);
    expect(inverse.edits.map((edit) => edit.kind)).toEqual(["trigger"]);
    const depth = h.workspace.runtime.historyDepth.undo;
    act(() => {
      h.workspace.execute(catalogCodeViewCommand(inverse.edits));
    });
    expect(h.workspace.runtime.historyDepth.undo).toBe(depth + 1);
    const project = h.graph().getEntry(h.graph().projectId) as unknown as {
      interactionIds: readonly string[];
    };
    const rules = project.interactionIds
      .map((id) => h.graph().getEntry(id))
      .filter(
        (entry): entry is InteractionEntry =>
          entry?.kind === "interaction" && entry.ownerId === h.gantt,
      );
    expect(rules.map((rule) => rule.trigger)).toEqual(["onPeriodChange"]);
    expect(h.result().code).toContain("onPeriodChange=");
    // (A When the Gantt does not offer — EventCalendar's slot select — is refused.)
    const hidden = catalogCodeViewInverse(
      before,
      before.code.replace("onScaleChange=", "onSlotSelect="),
    );
    expect(hidden.edits).toEqual([]);
    expect(hidden.rejected[0]).toMatchObject({ reason: "unreadable" });
    act(() => {
      h.workspace.undo();
    });
    expect(h.result().code).toBe(before.code);
    h.view.unmount();
  });
});

describe("Code view imports — S2 방식 (사용자 결정 2026-12-05)", () => {
  const imports = (code: string) =>
    code.split("\n").filter((line) => line.startsWith("import {"));
  const components = (code: string) =>
    imports(code).filter((line) => line.includes("'@composition/components/"));

  it("a Gantt's parts come from the Gantt's file — one import line, as S2's `s2/Dialog` exports its parts", async () => {
    const h = await openGantt();
    const code = h.result().code;
    expect(components(code)).toEqual([
      expect.stringMatching(/from '@composition\/components\/Gantt';$/),
    ]);
    const names = /^import \{([^}]*)\}/
      .exec(components(code)[0]!)![1]!
      .split(", ")
      .sort();
    for (const name of [
      "Gantt",
      "Toolbar",
      "ActionButton",
      "Select",
      "Table",
      "Column",
      "Row",
      "Cell",
      "Collection",
    ])
      expect(names).toContain(name);
    // (RAC's Collection comes with the Table's — no `react-aria-components` line.)
    expect(code).not.toContain("from 'react-aria-components'");
    h.view.unmount();
  });

  it("a Form's fields come from their own files — S2 exports Form alone (사용자 결정 「S2 와 동일하게 Form 만」)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = await openAdr280Preview([]);
    const workspace = h.workspace;
    workspace.execute(
      catalogPaletteInsertCommand(
        {
          graph: workspace.runtime.graph,
          get records() {
            return workspace.root.domInputs;
          },
          selection: () => [],
          itemOfRecord: (id: string) => workspace.itemOfRecord(id),
          pageContent: () => ({ kind: "node" as const, id: BODY }),
          newId: workspace.newId,
        },
        "Form",
        {},
      )!,
    );
    const code = catalogCodeView(workspace.runtime.graph, HOME, DATA)!.code;
    expect(code).toMatch(/<Form[\s>][\s\S]*<\/Form>/);
    expect(components(code)).toContain(
      "import {Form} from '@composition/components/Form';",
    );
    // (Nothing rides on the Form's line: its fields come from their own files — a ButtonGroup's
    //  Button from the ButtonGroup's, as S2's `s2/ButtonGroup` exports Button.)
    const fromForm = components(code).filter((line) =>
      line.endsWith("'@composition/components/Form';"),
    );
    expect(fromForm).toEqual([
      "import {Form} from '@composition/components/Form';",
    ]);
    expect(code).toMatch(
      /^import \{[^}]*\bTextField\b[^}]*\} from '@composition\/components\/TextField';$/m,
    );
    expect(components(code).length).toBeGreaterThan(1);
    h.view.unmount();
  });

  it("one name from one file: a page Button outside the Gantt keeps the Button's own file, and the code reads back", async () => {
    const h = await openGantt();
    const workspace = h.workspace;
    act(() => {
      workspace.execute(
        catalogPaletteInsertCommand(
          {
            graph: workspace.runtime.graph,
            get records() {
              return workspace.root.domInputs;
            },
            selection: () => [],
            itemOfRecord: (id: string) => workspace.itemOfRecord(id),
            pageContent: () => ({ kind: "node" as const, id: BODY }),
            newId: workspace.newId,
          },
          "Button",
          {},
        )!,
      );
    });
    const code = h.result().code;
    const lines = components(code);
    const button = lines.filter((line) => /[{ ]Button[,}]/.test(line));
    expect(button).toEqual([
      "import {Button} from '@composition/components/Button';",
    ]);
    expect(lines.find((line) => line.endsWith("/Gantt';"))).not.toMatch(
      /[{ ]Button[,}]/,
    );
    const session = catalogCodeViewSession(h.graph(), HOME, DATA)!;
    const whole = [
      {
        fromA: 0,
        toA: session.baseline.code.length,
        insert: session.baseline.code,
      },
    ];
    const plan = catalogCodeViewPlan({
      reader: h.graph().commandReader,
      session,
      edited: session.baseline.code,
      changes: whole,
      data: DATA,
      newId: h.workspace.newId,
      strict: true,
    });
    expect(plan.rejected).toEqual([]);
    h.view.unmount();
  });
});

describe("ADR-332 fixed runtime parts in Code view — the same path for EventCalendar", () => {
  it("the palette EventCalendar writes no editor `<Modal>` with its buttons' slot", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = await openAdr280Preview([]);
    const workspace = h.workspace;
    workspace.execute(
      catalogPaletteInsertCommand(
        {
          graph: workspace.runtime.graph,
          get records() {
            return workspace.root.domInputs;
          },
          selection: () => workspace.session.getSnapshot().selection,
          itemOfRecord: (id: string) => workspace.itemOfRecord(id),
          pageContent: () => ({ kind: "node" as const, id: BODY }),
          newId: workspace.newId,
        },
        "EventCalendar",
        {},
      )!,
    );
    const code = catalogCodeView(workspace.runtime.graph, HOME, {
      collections: [],
      endpoints: [],
    })!.code;
    expect(code).toContain("<EventCalendar");
    expect(code).not.toContain('<Slot name="button-group/Buttons">');
    h.view.unmount();
  });
});

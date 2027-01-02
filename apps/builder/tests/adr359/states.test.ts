/**
 * ADR-359 Phase 0 item 10 (§2.3 · §4.4 · §5 — Phase 4, G2 · G3) — what a part is in a state: the
 * Canvas's record beside the element the DOM consumer renders (React's server markup: no browser, no
 * pointer or key).
 */
import "fake-indexeddb/auto";
import { renderToStaticMarkup } from "react-dom/server";
import { act } from "react";
import { createRoot } from "react-dom/client";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import {
  openAdr296,
  type Adr296Harness,
} from "@/preview/catalog/__tests__/support/adr296Harness";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { insertNodes } from "../../../../packages/shared/src/catalog/commands";
import type {
  AuthoredValue,
  NodeEntry,
  NodeId,
} from "../../../../packages/shared/src/catalog/document/types";
import { COMPONENT_RULES_TABLE } from "../../../../packages/shared/src/catalog/generated/componentRulesTable";
import {
  catalogNodeState,
  resolveCatalogNode,
} from "../../../../packages/shared/src/catalog/resolution/resolver";
import { catalogStateValue } from "../../../../packages/shared/src/catalog/runtime/presence";
import { catalogRulePaint } from "../../../../packages/shared/src/catalog/runtime/rulePaint";
import { catalogStateStylesheet } from "../../../../packages/shared/src/catalog/runtime/stateStyles";
import { setFields } from "../../../../packages/shared/src/catalog/commands";
import { expectFrozen } from "./frozen";
import { nodeEntry, paletteTypes, set } from "./support";

const BODY = "project:node:home-body" as NodeId;

const markupOf = (h: Adr296Harness, id: NodeId) => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    renderCatalogDom(h.workspace.root, h.workspace.recordsOfNode(id)[0]!),
  );
  return host;
};
const isOff = (element: Element | null | undefined) =>
  !!element?.matches(":disabled, [data-disabled], [aria-disabled=true]");

const insert = (h: Adr296Harness, entries: ReturnType<typeof nodeEntry>[]) =>
  h.run(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries,
      rootIds: [entries[0]!.id],
      newId: h.workspace.newId,
    }),
  );

it("FAILS NOW (Phase 4, G2) — a selected ToggleButton's own state color: in the sheet, not on the Canvas", async () => {
  const h = await openAdr296();
  try {
    const stateRules = {
      selected: { color: set("#aa0000") },
      hover: { color: set("#0000bb"), backgroundColor: set("#654321") },
    };
    const rows: unknown[] = [];
    for (const definitionId of [
      "lib:definition:type-ToggleButton",
      catalogPaletteDefinitionId(h.library, "ToggleButton"),
    ])
      for (const isSelected of [true, false]) {
        const entry = nodeEntry(`toggle-${rows.length}`, definitionId, {
          props: { isSelected },
          stateRules,
        });
        insert(h, [entry]);
        for (const state of [
          undefined,
          "selected",
          "hover",
          "selectedHover",
        ] as const) {
          const node = resolveCatalogNode(h.graph(), entry.id, state);
          const paint = catalogRulePaint({
            type: "ToggleButton",
            node,
            rule: COMPONENT_RULES_TABLE.ToggleButton,
            authoredVisual: {},
            state: catalogNodeState(node.displayState, state),
          } as never) as unknown as { props: Record<string, unknown> };
          const visual = node.visual as Record<string, unknown>;
          rows.push({
            definitionId,
            isSelected,
            state: state ?? "as the page asks",
            stated: node.stateVisual,
            color: visual.color ?? null,
            backgroundColor: visual.backgroundColor ?? null,
            ruleSeesSelected: paint.props.isSelected ?? null,
          });
        }
      }
    // The sheet's order is the DOM's answer: the later rule wins (same specificity, `!important`).
    const order = catalogStateStylesheet()
      .split("\n")
      .filter((line) => /^\[data-catalog-[a-z-]+~="color"/.test(line))
      .map((line) => /^\[data-catalog-([a-z-]+)~/.exec(line)![1]);
    expectFrozen("authored-states", { rows, domOrder: order });
  } finally {
    h.workspace.dispose();
  }
});

it("types whose element gets a state value the document states (`lost` is not judged type by type yet)", async () => {
  const now: Record<string, string[]> = {
    reaches: [],
    lost: [],
    "no element": [],
  };
  for (const type of paletteTypes()) {
    const h = await openAdr296();
    try {
      const id = h.add(type);
      h.run((reader) => ({
        label: "State",
        ops: [
          {
            kind: "put",
            entry: {
              ...(reader.getEntry(id) as NodeEntry),
              stateRules: { hover: { opacity: set(0.5) } },
            },
          },
        ],
      }));
      const host = markupOf(h, id);
      // (A hidden file input draws nothing — FileTrigger's box is its Button, another node.)
      const verdict = host.querySelector(
        '[data-catalog-hover~="opacity"]:not(input[type="file"])',
      )
        ? "reaches"
        : host.firstElementChild
          ? "lost"
          : "no element";
      now[verdict]!.push(type);
    } finally {
      h.workspace.dispose();
    }
  }
  expectFrozen("state-values-in-the-dom", now);
});

it("a general Group's error and read-only state reach its element, as on the Canvas (G3)", async () => {
  const now: Record<string, unknown> = {};
  for (const key of ["isInvalid", "isReadOnly", "isDisabled"] as const) {
    const h = await openAdr296();
    try {
      // (`isReadOnly` is no key a `showWhen` names.)
      const showWhen = key === "isReadOnly" ? undefined : { all: [key] };
      insert(h, [
        nodeEntry("group", "lib:definition:type-Group", {
          children: ["mark"],
          props: { [key]: true },
        }),
        nodeEntry("mark", "lib:definition:text", {
          props: { children: "MARK" },
          showWhen,
        }),
      ]);
      const mark = [...h.workspace.root.canvasInputs.values()].find(
        (record) => record.sourceId === "project:node:mark",
      )!;
      const host = markupOf(h, "project:node:group" as NodeId);
      const group = host.querySelector(".react-aria-Group");
      now[key] = {
        canvasShowsMark: mark.hidden !== true,
        domShowsMark: host.textContent?.includes("MARK") ?? false,
        attributes: [...(group?.attributes ?? [])]
          .map((attribute) => attribute.name)
          .filter((name) => /^data-(invalid|readonly|disabled)$/.test(name)),
      };
    } finally {
      h.workspace.dispose();
    }
  }
  for (const [key, seen] of Object.entries(now) as [
    string,
    { canvasShowsMark: boolean; domShowsMark: boolean; attributes: string[] },
  ][]) {
    expect([key, seen.canvasShowsMark]).toEqual([key, seen.domShowsMark]);
    const attribute = `data-${key.slice(2).toLowerCase()}`;
    expect([key, seen.attributes]).toEqual([key, [attribute]]);
  }
  expectFrozen("group-states", now);
});

const PAIRS = [
  ["ButtonGroup", "Button"],
  ["ButtonGroup", "LinkButton"],
  ["ActionButtonGroup", "ActionButton"],
  ["Toolbar", "ActionButton"],
] as const;

it("a parent's disabled state and the child's own (§5.3 — kept as it is)", async () => {
  const now: Record<string, unknown> = {};
  for (const [owner, child] of PAIRS)
    for (const between of [false, true]) {
      const h = await openAdr296();
      try {
        const group = h.add(owner, { isDisabled: true });
        let button: NodeId;
        try {
          const parent = between ? h.add("frame", {}, group) : group;
          button = h.add(child, {}, parent);
        } catch (error) {
          now[`${owner} > ${between ? "frame > " : ""}${child}`] =
            (error as { code?: string }).code ?? "not placed";
          continue;
        }
        const look = () => {
          const root = h.workspace.root;
          const record = [...root.canvasInputs.values()].find(
            (item) => item.sourceId === button && root.typeOf(item) === child,
          )!;
          const element = markupOf(h, group).querySelector(
            `[data-catalog-id="${record.id}"]`,
          );
          const canvas = catalogStateValue(
            record,
            "isDisabled",
            (key) => root.canvasInputs.get(key),
            (item) => root.typeOf(item),
          );
          return { canvas, dom: isOff(element) };
        };
        const own = (write: boolean | undefined) =>
          h.run(
            setFields({
              targets: [{ kind: "node", id: button }],
              props: {
                isDisabled:
                  write === undefined ? { kind: "remove" } : set(write),
              },
            }),
          );
        const each = () => {
          const omitted = look();
          own(true);
          const stated = look();
          own(false);
          const statedFalse = look();
          own(undefined);
          return { omitted, true: stated, false: statedFalse, reset: look() };
        };
        const disabled = each();
        h.declare(group, { isDisabled: false });
        const enabled = each();
        h.declare(group, { isDisabled: true });
        now[`${owner} > ${between ? "frame > " : ""}${child}`] = {
          disabled,
          enabled,
          disabledAgain: look(),
          saved: h.node(button).props.isDisabled ?? null,
        };
      } finally {
        h.workspace.dispose();
      }
    }
  expectFrozen("parent-disabled", now);
});

const number = (props: Record<string, AuthoredValue>) => ({
  minValue: 0,
  maxValue: 100,
  step: 1,
  ...props,
});
/** §5.2's rows, then the other fields with a button of their own. */
const FIELDS: readonly [
  string,
  Readonly<Record<string, Record<string, AuthoredValue>>>,
][] = [
  [
    "NumberField",
    {
      "value 0": number({ value: "0" }),
      "value 50": number({ value: "50" }),
      "value 100": number({ value: "100" }),
      "no value": number({ value: "" }),
      "value 50, read only": number({ value: "50", isReadOnly: true }),
      "value 50, disabled": number({ value: "50", isDisabled: true }),
      "value 50, max 50": number({ value: "50", maxValue: 50 }),
      "no range": { value: "50" },
      "value 99.5": number({ value: "99.5" }),
    },
  ],
  ...(["ComboBox", "DatePicker", "DateRangePicker", "Select"] as const).map(
    (type): [string, Record<string, Record<string, AuthoredValue>>] => [
      type,
      {
        resting: {},
        readOnly: { isReadOnly: true },
        disabled: { isDisabled: true },
      },
    ],
  ),
];

it("a field's buttons are disabled on the Canvas as in the DOM (§5.2 — G3)", async () => {
  const now: Record<string, unknown> = {};
  for (const [type, cases] of FIELDS)
    for (const [name, props] of Object.entries(cases)) {
      const h = await openAdr296();
      try {
        const id = h.add(type, props);
        const host = markupOf(h, id);
        const buttons = [...h.workspace.root.canvasInputs.values()]
          .filter(
            (record) =>
              record.id.includes(id) &&
              /button/i.test(record.bindingId ?? "") &&
              record.hidden !== true,
          )
          .map((record) => {
            const element = host.querySelector(
              `[data-catalog-id="${record.id}"]`,
            );
            const button = element?.matches("button")
              ? element
              : element?.querySelector("button");
            return {
              part: String(record.props.slot ?? record.bindingId),
              canvas:
                record.props.isDisabled === true ||
                record.derivedProps?.isDisabled === true,
              dom: button ? isOff(button) : "no button",
            };
          });
        now[`${type}: ${name}`] = buttons;
      } catch (error) {
        now[`${type}: ${name}`] =
          (error as { code?: string }).code ?? "not rendered";
      } finally {
        h.workspace.dispose();
      }
    }
  for (const [name, buttons] of Object.entries(now))
    for (const button of buttons as { canvas: boolean; dom: unknown }[])
      if (typeof button.dom === "boolean")
        expect([name, button]).toEqual([
          name,
          { ...button, canvas: button.dom },
        ]);
  expectFrozen("field-buttons", now);
});

/** The Canvas's disabled state of each button of a field (and its glyph's), by its slot. */
const buttonsOf = (h: Adr296Harness, id: NodeId) =>
  Object.fromEntries(
    [...h.workspace.root.canvasInputs.values()]
      .filter(
        (record) =>
          record.id.includes(id) &&
          record.bindingId === "button" &&
          record.hidden !== true,
      )
      .map((record) => [
        String(record.props.slot ?? "button"),
        record.props.isDisabled === true ||
          record.derivedProps?.isDisabled === true,
      ]),
  );

it("a field's buttons follow an edit of the field (§5.2 — G3)", async () => {
  const h = await openAdr296();
  try {
    const id = h.add("NumberField", number({ value: "50" }));
    const both = (decrement: boolean, increment: boolean) =>
      expect(buttonsOf(h, id)).toEqual({ decrement, increment });
    const declare = (props: Record<string, AuthoredValue | undefined>) =>
      h.run(
        setFields({
          targets: [{ kind: "node", id }],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [
              key,
              value === undefined ? { kind: "remove" } : set(value),
            ]),
          ),
        }),
      );
    both(false, false);
    declare({ maxValue: 50 });
    both(false, true);
    declare({ maxValue: undefined });
    both(false, false);
    declare({ minValue: 50 });
    both(true, false);
    declare({ minValue: 0, isReadOnly: true });
    both(true, true);
    declare({ isReadOnly: false });
    both(false, false);
    // (Percent — RAC steps 0.01 when none is written.)
    declare({
      value: "1",
      maxValue: 1,
      step: undefined,
      formatOptions: { style: "percent" },
    });
    both(false, true);
    // (I4 — the derived state is written to no node.)
    expect(JSON.stringify(h.node(id))).not.toContain("isDisabled");
  } finally {
    h.workspace.dispose();
  }
});

it("a field in a read-only or disabled frame disables its buttons on both (G3)", async () => {
  for (const flag of ["isDisabled", "isReadOnly"] as const) {
    const h = await openAdr296();
    try {
      const frame = h.add("frame", { [flag]: true });
      const id = h.add("NumberField", number({ value: "50" }), frame);
      expect([flag, buttonsOf(h, id)]).toEqual([
        flag,
        { decrement: true, increment: true },
      ]);
      for (const button of markupOf(h, frame).querySelectorAll("button"))
        expect([flag, isOff(button)]).toEqual([flag, true]);
      h.declare(frame, { [flag]: false });
      expect([flag, buttonsOf(h, id)]).toEqual([
        flag,
        { decrement: false, increment: false },
      ]);
    } finally {
      h.workspace.dispose();
    }
  }
});

it("a condition keeps its owner whatever the installed state is named (G11)", async () => {
  const { RAC_STATE_KEYS } =
    await import("../../../../packages/shared/src/catalog/generated/racStateKeys");
  const { moveNodes } =
    await import("../../../../packages/shared/src/catalog/commands");
  const { catalogExecutionIssues } =
    await import("../../../../packages/shared/src/catalog/runtime/executionConformance");
  const keys = RAC_STATE_KEYS as unknown as Record<string, readonly string[]>;
  const h = await openAdr296();
  const own = keys.Button!;
  try {
    insert(h, [
      nodeEntry("button", "lib:definition:type-Button", {
        children: ["off"],
        props: { isDisabled: true },
      }),
      nodeEntry("off", "lib:definition:text", {
        props: { children: "Off" },
        showWhen: {
          all: ["isDisabled"],
          from: { ancestor: { nodeId: "project:node:button" } },
        },
      }),
    ]);
    insert(h, [nodeEntry("frame", "lib:definition:type-frame")]);
    const button = "project:node:button" as NodeId;
    const shows = () => markupOf(h, button).textContent?.includes("Off");
    const move = () => {
      try {
        h.run(
          moveNodes({
            ids: [button],
            parent: { kind: "node", id: "project:node:frame" as NodeId },
            newId: h.workspace.newId,
          }),
        );
        return "moved";
      } catch (error) {
        return (error as { code?: string }).code;
      }
    };
    const named = { shows: shows() };
    keys.Button = own.filter((key) => key !== "isDisabled");
    expectFrozen("state-owner", {
      named,
      unnamed: {
        shows: shows(),
        move: move(),
        shownAfter: shows(),
        reported: catalogExecutionIssues(),
      },
    });
  } finally {
    keys.Button = own;
    h.workspace.dispose();
  }
});

it("the end of a NumberField's range is RAC's to keep: a visitor's step re-enables the button", async () => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const h = await openAdr296();
  const host = document.body.appendChild(document.createElement("div"));
  const view = createRoot(host);
  try {
    const id = h.add("NumberField", number({ value: "100" }));
    expect(buttonsOf(h, id).increment).toBe(true);
    await act(async () =>
      view.render(
        renderCatalogDom(h.workspace.root, h.workspace.recordsOfNode(id)[0]!),
      ),
    );
    const button = (slot: string) =>
      host.querySelector<HTMLButtonElement>(`button[slot="${slot}"]`)!;
    expect(button("increment").disabled).toBe(true);
    await act(async () => {
      await userEvent.click(button("decrement"));
    });
    expect(button("increment").disabled).toBe(false);
  } finally {
    await act(async () => view.unmount());
    host.remove();
    h.workspace.dispose();
  }
});

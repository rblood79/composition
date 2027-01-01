/**
 * ADR-359 Phase 0 item 10 (§2.3 · §4.4 · §5 — Phase 4, G2 · G3) — what a part is in a state: the
 * Canvas's record beside the element the DOM consumer renders (React's server markup: no browser, no
 * pointer or key).
 */
import "fake-indexeddb/auto";
import { renderToStaticMarkup } from "react-dom/server";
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

it("FAILS NOW (Phase 4, G2) — types whose element never gets a state value the document states", async () => {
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
      const verdict = host.querySelector('[data-catalog-hover~="opacity"]')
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

it("FAILS NOW (Phase 4, G3) — a general Group's error and read-only state never reach its element", async () => {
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

it("FAILS NOW (Phase 4, G3) — a field's buttons: disabled in the DOM and not on the Canvas", async () => {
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
  expectFrozen("field-buttons", now);
});

it("FAILS NOW (Phase 3, G11) — the condition's owner is lost with the installed state's name", async () => {
  const { RAC_STATE_KEYS } =
    await import("../../../../packages/shared/src/catalog/generated/racStateKeys");
  const { moveNodes } =
    await import("../../../../packages/shared/src/catalog/commands");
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
    const before = JSON.stringify(h.graph().exportDocument());
    const now = { named: { shows: shows() }, unnamed: {}, again: {} };
    keys.Button = own.filter((key) => key !== "isDisabled");
    now.unnamed = {
      shows: shows(),
      move: move(),
      document:
        JSON.stringify(h.graph().exportDocument()) === before
          ? "kept"
          : "changed",
    };
    keys.Button = own;
    now.again = { move: move(), shows: shows() };
    expect(now.again).toEqual({ move: "moved", shows: true });
    expectFrozen("state-owner", now);
  } finally {
    keys.Button = own;
    h.workspace.dispose();
  }
});

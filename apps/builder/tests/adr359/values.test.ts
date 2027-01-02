/**
 * ADR-359 Phase 0 item 10 (§3.7 — Phase 2 answers) — an origin's default, the value an instance states
 * and what the two consumers' records get, through the workspace's own commands.
 */
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  edit,
  openAdr296,
  type Adr296Harness,
} from "@/preview/catalog/__tests__/support/adr296Harness";
import { createCatalogAiWriteHost } from "@/builder/catalogRuntime/aiHost";
import {
  catalogEditContract,
  catalogPropBaseValue,
  catalogSemanticPatchCommand,
} from "@/builder/catalogRuntime/editContract";
import { NullLayoutEngine } from "@/builder/catalogRuntime/nullLayoutEngine";
import {
  catalogPaletteDefinitionId,
  catalogPaletteInsertPlan,
} from "@/builder/catalogRuntime/paletteInsert";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { catalogThemeState } from "@/builder/catalogRuntime/theme";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { getAiCatalogEntry } from "@/services/ai/catalog/componentCatalog";
import {
  setFields,
  setLibraryDefault,
} from "../../../../packages/shared/src/catalog/commands";
import { createCatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type {
  AuthoredValue,
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
} from "../../../../packages/shared/src/catalog/document/types";
import { expectFrozen } from "./frozen";
import {
  countBy,
  creationFields,
  paletteTypes,
  same,
  sampleValue,
  set,
  type CreationField,
} from "./support";

const BODY = "project:node:home-body" as NodeId;
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const editOf = (workspace: CatalogWorkspace, id: NodeId, key: string) =>
  catalogEditContract(workspace.runtime.graph, workspace.readModel, {
    kind: "node",
    id,
  }).fields.find((field) => field.key === key && field.origin === "semantic");

/** The node's stated value, what the panel says and what each consumer's record holds. */
function read(workspace: CatalogWorkspace, id: NodeId, key: string) {
  const record = workspace.recordsOfNode(id)[0]!;
  const entry = workspace.runtime.graph.getEntry(id) as NodeEntry;
  return {
    stated: entry.props[key] ?? null,
    panel: editOf(workspace, id, key)?.currentValue,
    canvas: workspace.root.canvasInputs.get(record)?.props[key],
    dom: workspace.root.domInputs.get(record)?.props[key],
  };
}

/** Every record of the instance: what its parts get too. */
const treeOf = (workspace: CatalogWorkspace, id: NodeId) =>
  (["canvasInputs", "domInputs"] as const).map((side) =>
    [...workspace.root[side].values()]
      .filter((record) => record.id.includes(id))
      .map((record) => [record.bindingId, record.props, record.hidden]),
  );

const setDefault = (
  h: Adr296Harness,
  definitionId: LibraryDefinitionId,
  key: string,
  value: AuthoredValue,
) =>
  h.run(
    setLibraryDefault({
      definitionId,
      scope: "defaults",
      key,
      write: set(value),
      newId: h.workspace.newId,
    }),
  );

const deepFreeze = <T>(value: T): T => {
  if (value !== null && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

const nodeOfRecord = (h: Adr296Harness, record: string) =>
  (h.workspace.positionOfRecord(record)!.target as { id: NodeId }).id;

const clear = (h: Adr296Harness, id: NodeId, key: string) => {
  if (h.node(id).props[key])
    h.run(
      setFields({
        targets: [{ kind: "node", id }],
        props: { [key]: { kind: "remove" } },
      }),
    );
};

/** A different value for the origin's default that the installed part takes. */
const ANOTHER: Readonly<Record<string, AuthoredValue>> = {
  target: "_blank",
  rel: "noopener",
  staticColor: "white",
  "OtpInput.value": "123456",
  "SelectBoxGroup.defaultSelectedKeys": ["two"],
  "SelectBoxGroup.disabledKeys": ["two"],
  "Card.size": "L",
  "Card.variant": "secondary",
};
function anotherValue(
  type: string,
  root: string | undefined,
  field: CreationField,
  now: unknown,
): AuthoredValue {
  const { key } = field;
  const own =
    ANOTHER[`${type}.${key}`] ?? ANOTHER[`${root}.${key}`] ?? ANOTHER[key];
  if (own !== undefined) return own;
  const sample = sampleValue(type, field);
  if (!same(sample, now)) return sample;
  if (typeof now === "boolean") return !now;
  const choice = field.options?.find((option) => option.value !== now)?.value;
  if (choice !== undefined) return choice as AuthoredValue;
  return typeof now === "number" ? now + 1 : "other";
}

interface InheritanceRow {
  type: string;
  key: string;
  origin: LibraryDefinitionId;
  value?: AuthoredValue;
  /** What the records do: when the origin's default changes, then when the instance states it. */
  result:
    "origin" | "origin and statement" | "statement only" | "neither" | string;
}

let inheritance: Promise<InheritanceRow[]> | undefined;
const inheritanceRows = () =>
  (inheritance ??= (async () => {
    const rows: InheritanceRow[] = [];
    for (const type of paletteTypes())
      for (const field of creationFields(type)) {
        const { key } = field;
        const h = await openAdr296();
        try {
          const origin = catalogPaletteDefinitionId(h.library, type);
          const definition = h.library.definitions.get(origin)!;
          if (!definition.accepts[key]) continue;
          const template =
            definition.mode === "composite"
              ? h.library.templates.get(definition.templateRootId as never)
              : undefined;
          const root =
            template &&
            h.library.definitions.get(
              template.definitionId as LibraryDefinitionId,
            )?.name;
          const id = h.add(type);
          clear(h, id, key);
          const value = anotherValue(
            type,
            root,
            field,
            editOf(h.workspace, id, key)?.currentValue,
          );
          const row: InheritanceRow = { type, key, origin, value, result: "" };
          rows.push(row);
          const before = treeOf(h.workspace, id);
          try {
            setDefault(h, origin, key, value);
          } catch (error) {
            row.result = `refused:${(error as { code?: string }).code}`;
            continue;
          }
          const inherited = treeOf(h.workspace, id);
          h.declare(id, { [key]: value });
          const byOrigin = !same(before, inherited);
          const byStatement = !same(inherited, treeOf(h.workspace, id));
          row.result = byOrigin
            ? byStatement
              ? "origin and statement"
              : "origin"
            : byStatement
              ? "statement only"
              : "neither";
        } finally {
          h.workspace.dispose();
        }
      }
    return rows;
  })());

it("272 keys an origin takes itself: who the records follow", async () => {
  const rows = await inheritanceRows();
  expect({
    rows: rows.length,
    types: new Set(rows.map((row) => row.type)).size,
  }).toEqual({ rows: 272, types: 70 });
  expectFrozen("inheritance", {
    counts: countBy(rows, (row) => row.result),
    rows,
  });
});

/** Opened again from its JSON, as a file is. */
function reopened(h: Adr296Harness) {
  return new CatalogWorkspace(
    createCatalogGraph(json(h.graph().exportDocument()), h.library),
    new CatalogStorage(indexedDB, `adr359-${Math.random()}`),
    {
      engine: new NullLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
    },
  );
}

it("an instance that states nothing follows its origin's new default (Phase 2, G10)", async () => {
  // The pairs Phase 0 found frozen at the origin's old default (62, and ColorPicker's shared color
  // once Phase 1 let it be written) — the file names them and holds what they show now.
  const cases = (
    JSON.parse(
      readFileSync(
        "tests/adr359/baseline/origin-default-not-followed.json",
        "utf8",
      ),
    ) as { rows: { type: string; key: string; origin: AuthoredValue }[] }
  ).rows;
  expect({
    pairs: cases.length,
    types: new Set(cases.map((row) => row.type)).size,
  }).toEqual({ pairs: 63, types: 18 });
  const rows: Record<string, unknown>[] = [];
  for (const { type, key, origin: value } of cases) {
    const h = await openAdr296();
    try {
      const origin = catalogPaletteDefinitionId(h.library, type);
      const placed = h.add(type);
      clear(h, placed, key);
      setDefault(h, origin, key, value);
      const plan = catalogPaletteInsertPlan(
        {
          graph: h.graph(),
          records: h.workspace.root.domInputs,
          selection: () => [],
          itemOfRecord: (record: string) => h.workspace.itemOfRecord(record),
          pageContent: () => ({ kind: "node", id: BODY }),
          newId: h.workspace.newId,
        } as never,
        type,
      ) as { command?: Parameters<Adr296Harness["run"]>[0]; id: NodeId };
      h.run(plan.command!);
      const again = reopened(h);
      try {
        const before = read(again, placed, key);
        const after = read(again, plan.id, key);
        for (const shown of [before, after]) {
          expect(shown.stated).toBeNull();
          expect(shown.panel).toEqual(value);
          for (const side of [shown.canvas, shown.dom])
            if (side !== undefined) expect(side).toEqual(value);
        }
        rows.push({
          type,
          key,
          origin: value,
          placedBefore: before,
          placedAfter: after,
        });
      } finally {
        again.dispose();
      }
    } finally {
      h.workspace.dispose();
    }
  }
  expectFrozen("origin-default-not-followed", { rows });
});

it("what creation is told a key rests at is what it gets (Phase 2, G10)", async () => {
  const rows: Record<string, unknown>[] = [];
  for (const type of paletteTypes()) {
    const h = await openAdr296();
    try {
      const host = createCatalogAiWriteHost(h.workspace);
      const made = (await host.create({
        type,
        parentId: null,
        props: {},
      } as never)) as unknown as { ok: boolean; elementId: string };
      if (!made.ok) {
        rows.push({ type, error: "not created" });
        continue;
      }
      const id = nodeOfRecord(h, made.elementId);
      const advertised = getAiCatalogEntry(type)?.props;
      for (const field of creationFields(type)) {
        const now = read(h.workspace, id, field.key);
        if (field.baseValue === undefined || now.panel === undefined) continue;
        // (The panel and what each consumer draws — Phase 0 compared the panel alone.)
        if (
          [now.panel, now.canvas, now.dom].some(
            (shown) => shown !== undefined && !same(field.baseValue, shown),
          )
        )
          rows.push({
            type,
            key: field.key,
            told: field.baseValue,
            toldToAi: (
              advertised as
                | readonly { name: string; origin: string; default?: unknown }[]
                | undefined
            )?.find(
              (prop) => prop.name === field.key && prop.origin === "semantic",
            )?.default,
            ...now,
          });
      }
    } finally {
      h.workspace.dispose();
    }
  }
  expect(rows).toEqual([]);
  expectFrozen("creation-told-and-made", rows);
});

it("a value stated as the origin's own stays on every way in (Phase 2, decision 10)", async () => {
  const rows: Record<string, unknown>[] = [];
  for (const [key, base, other] of [
    ["size", "M", "L"],
    ["label", "Button", "Changed"],
    ["isDisabled", false, true],
    ["variant", "primary", "secondary"],
    ["fillStyle", "fill", "outline"],
    ["type", "button", "submit"],
  ] as const) {
    const h = await openAdr296();
    try {
      const host = createCatalogAiWriteHost(h.workspace);
      const made = (await host.create({
        type: "Button",
        parentId: null,
        props: { [key]: base },
      } as never)) as unknown as { elementId: string };
      const byAi = nodeOfRecord(h, made.elementId);
      const byCommand = h.add("Button");
      h.declare(byCommand, { [key]: base });
      const byPanel = h.add("Button");
      h.declare(byPanel, { [key]: other });
      const target = { kind: "node" as const, id: byPanel };
      const command = catalogSemanticPatchCommand(
        [target],
        { [key]: base },
        (at, name) => h.workspace.readModel.propSource(at, name).own,
        (at, name) => catalogPropBaseValue(h.graph(), at, name),
      );
      if (command) h.run(command);
      const nodes = { byAi, byPanel, byCommand, omitted: h.add("Button") };
      const stated = Object.fromEntries(
        Object.entries(nodes).map(([name, id]) => [
          name,
          !!h.node(id).props[key],
        ]),
      );
      setDefault(
        h,
        catalogPaletteDefinitionId(h.library, "Button"),
        key,
        other,
      );
      rows.push({
        key,
        base,
        other,
        stated,
        after: Object.fromEntries(
          Object.entries(nodes).map(([name, id]) => {
            const { stated: _stated, ...rest } = read(h.workspace, id, key);
            return [name, rest];
          }),
        ),
      });
    } finally {
      h.workspace.dispose();
    }
  }
  for (const row of rows)
    expect(row.stated).toEqual({
      byAi: true,
      byPanel: true,
      byCommand: true,
      omitted: false,
    });
  expectFrozen("stated-as-the-origin", rows);
});

it("a shared ColorPicker's own color stays on load (Phase 1, G9)", async () => {
  const h = await openAdr296();
  try {
    const button = h.add("Button");
    const origin = h.node(h.add("ColorPicker")).definitionId;
    const document = json(h.graph().exportDocument()) as unknown as {
      entries: Record<string, { overrideIds?: string[]; defaults?: unknown }>;
    };
    const override = "project:definitionOverride:test";
    const color = { defaultValue: set("#1247bb") };
    const openWith = (defaults: Record<string, unknown>) => {
      const given = json(document);
      given.entries[override] = {
        kind: "definitionOverride",
        id: override,
        targetId: origin,
        defaults: json(defaults),
        visual: {},
        stateRules: {},
      } as never;
      given.entries[h.graph().projectId]!.overrideIds = [override];
      const held = JSON.stringify(given);
      const frozen = deepFreeze(json(given));
      let whenFrozen = "opens";
      try {
        createCatalogGraph(frozen as never, h.library);
      } catch (error) {
        whenFrozen = (error as Error).constructor.name;
      }
      const graph = createCatalogGraph(given as never, h.library);
      const defaultsNow = () =>
        (
          json(graph.exportDocument()).entries as unknown as Record<
            string,
            { defaults: unknown }
          >
        )[override]!.defaults;
      const opened = defaultsNow();
      const workspace = new CatalogWorkspace(
        graph,
        new CatalogStorage(indexedDB, `adr359-${Math.random()}`),
        {
          engine: new NullLayoutEngine(),
          viewport: { width: 1000, height: 800 },
          autosaveSchedule: () => {},
          theme: catalogThemeState,
        },
      );
      try {
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: button }],
            props: { isDisabled: set(true) },
          }),
        );
        return {
          opened,
          afterAnotherEdit: defaultsNow(),
          callersCopy: JSON.stringify(given) === held ? "kept" : "changed",
          whenFrozen,
        };
      } finally {
        workspace.dispose();
      }
    };
    // A project put in the store and opened from it: the caller's own copy and what is read back.
    const given = json(document);
    given.entries[override] = {
      kind: "definitionOverride",
      id: override,
      targetId: origin,
      defaults: json(color),
      visual: {},
      stateRules: {},
    } as never;
    given.entries[h.graph().projectId]!.overrideIds = [override];
    const storage = new CatalogStorage(indexedDB, `adr359-${Math.random()}`);
    await storage.create(given as never, h.library);
    const loaded = (
      await storage.loadGraph(h.graph().projectId, h.library)
    ).exportDocument();
    const stored = {
      callersCopy: given.entries[override]!.defaults,
      reopened: (
        loaded.entries as unknown as Record<string, { defaults: unknown }>
      )[override]!.defaults,
    };
    let command = "ok";
    try {
      setDefault(h, origin as LibraryDefinitionId, "defaultValue", "#1247bb");
    } catch (error) {
      command = String((error as { code?: string }).code);
    }
    // (Control: on the instance itself the same value stays.)
    const placed = h.add("ColorPicker");
    h.declare(placed, { defaultValue: "#1247bb" });
    const onTheInstance = (
      createCatalogGraph(json(h.graph().exportDocument()), h.library).getEntry(
        placed,
      ) as NodeEntry
    ).props;
    expect(onTheInstance).toEqual(color);
    const now = {
      origin,
      colorAlone: openWith(color),
      colorAndShares: openWith({ ...color, sharesColor: set(true) }),
      onTheInstance,
      command,
      stored,
    };
    expectFrozen("shared-picker-color", now);
    // (Phase 1 — before it the color was gone, the caller's copy changed and a frozen input threw.)
    expect(now.colorAlone).toEqual({
      opened: color,
      afterAnotherEdit: color,
      callersCopy: "kept",
      whenFrozen: "opens",
    });
    expect(now.stored).toEqual({ callersCopy: color, reopened: color });
    expect(now.command).toBe("ok");
    expect(now.colorAndShares.opened).toEqual({
      ...color,
      sharesColor: set(true),
    });
  } finally {
    h.workspace.dispose();
  }
});

it("an unlisted size is refused by every way in, and a file that holds it keeps it (G1)", async () => {
  const h = await openAdr296();
  try {
    const host = createCatalogAiWriteHost(h.workspace);
    const answer = (run: () => unknown) => {
      try {
        run();
        return "saved";
      } catch (error) {
        return `refused:${(error as { code?: string }).code}`;
      }
    };
    const byAi = (await host.create({
      type: "Button",
      parentId: null,
      props: { size: "XXL" },
    } as never)) as unknown as { ok: boolean };
    const button = h.add("Button", { size: "L" });
    const command = answer(() => h.declare(button, { size: "XXL" }));
    const code = h.code();
    expect(code).toContain('size="L"');
    const applied = h.apply(edit(code, 'size="L"', 'size="XXL"')) as unknown;
    const byCode = h.node(button).props.size;
    // (A stored file keeps what it holds: written here into the saved text, as an old file has it.)
    const file = json(h.graph().exportDocument()) as {
      entries: Record<string, { props: Record<string, unknown> }>;
    };
    file.entries[button]!.props.size = set("XXL");
    const opened = createCatalogGraph(json(file as never), h.library);
    const again = reopened({ ...h, graph: () => opened } as typeof h);
    try {
      again.execute(
        setFields({
          targets: [{ kind: "node", id: button }],
          props: { isDisabled: set(true) },
        }),
      );
      expectFrozen("unlisted-size-by-way-in", {
        command,
        ai: byAi.ok ? "saved" : "refused",
        code: {
          answer: (applied as { ok?: boolean }).ok ?? applied,
          holds: byCode,
        },
        file: (opened.getEntry(button) as NodeEntry).props.size,
        afterAnotherFieldIsEdited: (
          again.runtime.graph.getEntry(button) as NodeEntry
        ).props.size,
      });
    } finally {
      again.dispose();
    }
  } finally {
    h.workspace.dispose();
  }
});

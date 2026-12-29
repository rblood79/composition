import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { ownedChildren } from "../../../../../../packages/shared/src/catalog/document/graph";
import {
  copyNodes,
  detachInstances,
  duplicateNodes,
  moveNodes,
  setFields,
  setSiteSettings,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { getPaletteItems } from "../../panels/components/paletteItems";
import { catalogPartSource } from "../../../../../../packages/shared/src/catalog/document/originFork";
import { resolveCatalogNode } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { readPropSource } from "../../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { catalogOriginKeepsChild } from "../../../../../../packages/shared/src/catalog/document/originKeptChildren";
import { catalogListPlace, catalogPlaceAmong } from "../insertParent";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A library origin placed while the Library is unlocked owns its slots' contents as it does while
 * locked (`ownSlotContents` — `materialize.ts` `librarySlotAddresses` walks the unlocked origin's
 * copy too): the same lists, copied from the copy — an edit of the unlocked origin included.
 */
const PROJECT = "project:project:unlocked-slots" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;

async function open(lang = "en") {
  const document = newCatalogProjectDocument({
    projectId: PROJECT,
    name: "Slots",
  });
  const project = document.entries[PROJECT];
  if (project?.kind === "project") project.site = { lang };
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, await buildCodeCatalogLibrary()),
    new CatalogStorage(indexedDB, `unlocked-slots-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  const host = hostOf(workspace);
  const add = (type: string) => {
    // (Into the page body each time — not into the last placed node.)
    workspace.session.select([]);
    const command = catalogPaletteInsertCommand(host, type);
    if (!command) throw new Error(`no place for ${type}`);
    return workspace.execute(command).plan.selectAfter![0] as NodeId;
  };
  return { workspace, add };
}

/** The palette's host over a workspace, inserting into the page body. */
function hostOf(workspace: CatalogWorkspace) {
  return {
    graph: workspace.runtime.graph,
    get records() {
      return workspace.root.domInputs;
    },
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
    pageContent: () => ({ kind: "node" as const, id: BODY }),
    newId: workspace.newId,
  };
}

/** The root of the unlocked origin's copy (`origin-component-<name>`) — none while not copied. */
function copyRootOf(
  workspace: CatalogWorkspace,
  name: string,
): NodeId | undefined {
  return workspace.runtime.graph.getDefinitionOverride(
    `lib:definition:origin-component-${name}` as never,
  )?.templateRootId as NodeId | undefined;
}

/** A placed instance's node and the nodes it owns, down its owned children. */
function* ownedNodes(workspace: CatalogWorkspace, rootId: NodeId) {
  const graph = workspace.runtime.graph;
  const stack = [rootId];
  while (stack.length) {
    const entry = graph.getEntry(stack.pop()!);
    if (entry?.kind !== "node") continue;
    yield entry;
    stack.push(...ownedChildren(entry));
  }
}

/** The label and children texts a node shows (resolved), down its records. */
function shownTexts(workspace: CatalogWorkspace, id: NodeId): string[] {
  const out: string[] = [];
  const walk = (record: ReturnType<typeof resolveCatalogNode>) => {
    for (const key of ["label", "children"])
      if (typeof record.props[key] === "string")
        out.push(record.props[key] as string);
    record.children.forEach(walk);
  };
  walk(resolveCatalogNode(workspace.runtime.graph, id));
  return out;
}

/** The unlocked Timeline copy's nodes whose library node has the label `english`, by that label. */
function timelineCopies(
  workspace: CatalogWorkspace,
  english: readonly string[],
): Map<string, NodeId> {
  const graph = workspace.runtime.graph;
  const map =
    graph.getDefinitionOverride(
      "lib:definition:origin-component-timeline" as never,
    )?.templateMap ?? {};
  const out = new Map<string, NodeId>();
  for (const [templateId, nodeId] of Object.entries(map)) {
    const label = graph.library.templates.get(templateId as never)?.props.label;
    if (typeof label === "string" && english.includes(label))
      out.set(label, nodeId as NodeId);
  }
  return out;
}

/** The slot fills a placed instance owns, as (list size) per fill — down its owned nodes. */
function ownedFills(workspace: CatalogWorkspace, rootId: NodeId): number[] {
  const sizes: number[] = [];
  for (const entry of ownedNodes(workspace, rootId))
    for (const override of entry.descendantOverrides)
      if (override.kind === "fillSlot") sizes.push(override.childIds.length);
  return sizes.sort((a, b) => a - b);
}

/** The literal texts (string props) of the nodes a placed instance owns — ids left out. */
function ownedTexts(workspace: CatalogWorkspace, rootId: NodeId): string[] {
  const texts: string[] = [];
  for (const entry of ownedNodes(workspace, rootId))
    if (entry.id !== rootId)
      for (const [key, write] of Object.entries(entry.props))
        if (write?.kind === "set" && typeof write.value === "string")
          texts.push(`${key}=${write.value}`);
  return texts.sort();
}

/** The text of the title Text a placed Card owns. */
function cardTitle(workspace: CatalogWorkspace, rootId: NodeId): unknown {
  return (
    titleOf(workspace, rootId)?.props.children as
      { value?: unknown } | undefined
  )?.value;
}

/** The title Text (`slot="title"`) among a node and the nodes it owns. */
function titleOf(workspace: CatalogWorkspace, rootId: NodeId) {
  for (const entry of ownedNodes(workspace, rootId))
    if (
      (entry.props.slot as { value?: unknown } | undefined)?.value === "title"
    )
      return entry;
  return undefined;
}

describe("an origin placed while the Library is unlocked owns its slots", () => {
  it.each(["en", "ko"])(
    "every palette item owns the same slot lists and texts unlocked as locked (site %s)",
    async (lang) => {
      const locked = await open(lang);
      const unlocked = await open(lang);
      unlocked.workspace.setLibraryUnlocked(true);
      const types = getPaletteItems().map((item) => item.type);
      const differ: string[] = [];
      let withSlots = 0;
      for (const type of types) {
        // (Some items have no place on a page body — Slot, a chart's parts: only inside their owner.)
        let placed: NodeId;
        try {
          placed = locked.add(type);
        } catch (error) {
          expect(String(error)).toContain(`no place for ${type}`);
          continue;
        }
        const other = unlocked.add(type);
        const want = ownedFills(locked.workspace, placed);
        const got = ownedFills(unlocked.workspace, other);
        if (want.length) withSlots++;
        if (JSON.stringify(want) !== JSON.stringify(got))
          differ.push(`${type}: locked ${want} / unlocked ${got}`);
        const wantTexts = ownedTexts(locked.workspace, placed);
        const gotTexts = ownedTexts(unlocked.workspace, other);
        const missing = wantTexts.filter((text) => !gotTexts.includes(text));
        const extra = gotTexts.filter((text) => !wantTexts.includes(text));
        if (missing.length || extra.length)
          differ.push(`${type} texts: locked ${missing} / unlocked ${extra}`);
      }
      expect(withSlots).toBeGreaterThan(40);
      expect(differ).toEqual([]);
    },
    300_000,
  );

  it("copies the unlocked origin's edited contents, not the library's", async () => {
    const { workspace, add } = await open();
    const graph = workspace.runtime.graph;
    workspace.setLibraryUnlocked(true);
    // The origin copy's title Text.
    const title = titleOf(workspace, copyRootOf(workspace, "card")!)?.id;
    expect(title).toBeDefined();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: title! }],
        props: { children: { kind: "set", value: "Edited origin title" } },
        label: "Title",
      }),
    );
    const placed = add("Card");
    expect(ownedTexts(workspace, placed)).toContain(
      "children=Edited origin title",
    );
    // The origin's own node is not one of the placed Card's.
    expect(ownedChildren(graph.getEntry(placed)!)).not.toContain(title);
  });
  /** Every stored address the placed nodes hold names library positions or their own nodes. */
  const copyIdsIn = (workspace: CatalogWorkspace, rootId: NodeId) => {
    const graph = workspace.runtime.graph;
    const found: string[] = [];
    for (const entry of ownedNodes(workspace, rootId))
      for (const override of entry.descendantOverrides)
        for (const id of [
          ...override.address.instances,
          ...override.address.templatePath,
        ])
          if (!id.startsWith("lib:") && graph.getEntry(id)?.kind !== "node")
            found.push(id);
    return found;
  };

  it("keeps the placed contents when the Library is locked again — the addresses go back to the library", async () => {
    const { workspace, add } = await open();
    workspace.setLibraryUnlocked(true);
    const card = add("Card");
    const gantt = add("Gantt");
    const before = [ownedFills(workspace, card), ownedFills(workspace, gantt)];
    const title = cardTitle(workspace, card);
    expect(typeof title).toBe("string");
    workspace.setLibraryUnlocked(false);
    const graph = workspace.runtime.graph;
    // (Nobody edited the copies: they went back to the library.)
    expect(copyRootOf(workspace, "card")).toBeUndefined();
    expect([ownedFills(workspace, card), ownedFills(workspace, gantt)]).toEqual(
      before,
    );
    for (const id of [card, gantt]) {
      const entry = graph.getEntry(id);
      if (entry?.kind !== "node") throw new Error(`${id} is no node`);
      for (const override of entry.descendantOverrides)
        expect(
          override.address.templatePath.every((step) =>
            step.startsWith("lib:"),
          ),
        ).toBe(true);
      expect(copyIdsIn(workspace, id)).toEqual([]);
    }
    // The Canvas still draws the placed Card's title.
    expect(cardTitle(workspace, card)).toBe(title);
    expect(
      [...workspace.root.canvasInputs.values()].some(
        (record) => record.props.children === title,
      ),
    ).toBe(true);
  });

  it("opens a project saved with the Library unlocked — the placed contents stay", async () => {
    const library = await buildCodeCatalogLibrary();
    const storage = new CatalogStorage(
      indexedDB,
      `unlocked-slots-reopen-${Math.random()}`,
    );
    const options = {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    };
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({ projectId: PROJECT, name: "Slots" }),
        library,
      ),
      storage,
      options,
    );
    await storage.create(workspace.runtime.graph.exportDocument(), library);
    workspace.setLibraryUnlocked(true);
    const command = catalogPaletteInsertCommand(hostOf(workspace), "Card")!;
    const card = workspace.execute(command).plan.selectAfter![0] as NodeId;
    const fills = ownedFills(workspace, card);
    expect(fills.length).toBeGreaterThan(0);
    const title = cardTitle(workspace, card);
    expect(typeof title).toBe("string");
    // A reload while unlocked: the copies and the placed Card's copy addresses are saved.
    await workspace.runtime.save();
    workspace.dispose();
    // (Opening locks the Library: the unedited copies go back, the addresses with them.)
    const reopened = new CatalogWorkspace(
      new CatalogGraph(await storage.load(PROJECT, library), library),
      storage,
      options,
    );
    expect(reopened.isLibraryUnlocked).toBe(false);
    expect(copyRootOf(reopened, "card")).toBeUndefined();
    expect(ownedFills(reopened, card)).toEqual(fills);
    expect(copyIdsIn(reopened, card)).toEqual([]);
    // The Card still draws its title.
    expect(cardTitle(reopened, card)).toBe(title);
    expect(
      [...reopened.root.canvasInputs.values()].some(
        (record) => record.props.children === title,
      ),
    ).toBe(true);
  });
  it.each([
    ["ko", "ko"],
    ["en", "ko"],
    ["ko", "en"],
    ["zh-Hant-TW", "fr-CA"],
  ])(
    "unlocking or locking changes no shown text, the site's language is followed (unlocked in %s, locked in %s)",
    async (unlockIn, lockIn) => {
      const { workspace, add } = await open(unlockIn);
      const placed = add("Timeline");
      const shown = (id: NodeId) => shownTexts(workspace, id);
      const locked = shown(placed);
      expect(locked).toContain(
        unlockIn === "ko" ? "주문 접수" : "Order placed",
      );
      // (Any site language unlocks — the copy holds the library's texts.)
      workspace.setLibraryUnlocked(true);
      const copy = copyRootOf(workspace, "timeline")!;
      expect(shown(placed)).toEqual(locked);
      // The Library card's unlocked copy shows what the locked origin showed.
      expect(shown(copy)).toContain(
        unlockIn === "ko" ? "주문 접수" : "Order placed",
      );
      if (lockIn !== unlockIn) {
        workspace.execute(setSiteSettings({ patch: { lang: lockIn } }));
        // The unlocked copy follows the site's language as the locked origin does.
        const korean = lockIn.startsWith("ko");
        expect(shown(copy)).toContain(korean ? "주문 접수" : "Order placed");
      }
      const unlocked = shown(placed);
      workspace.setLibraryUnlocked(false);
      // (Nobody edited the copies: every one went back to the library.)
      expect(copyRootOf(workspace, "timeline")).toBeUndefined();
      expect(shown(placed)).toEqual(unlocked);
    },
  );
  it("keeps a copy whose texts the user changed to another language's sample texts (unlocked in English, edited to the Korean)", async () => {
    const { workspace } = await open("en");
    const graph = workspace.runtime.graph;
    workspace.setLibraryUnlocked(true);
    const korean: Record<string, string> = {
      "Order placed": "주문 접수",
      Shipped: "출고",
      Delivered: "배송 완료",
    };
    const copies = timelineCopies(workspace, Object.keys(korean));
    expect(copies.size).toBe(3);
    for (const [english, id] of copies)
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: { label: { kind: "set", value: korean[english] } },
          label: "Label",
        }),
      );
    workspace.setLibraryUnlocked(false);
    // The user's edits stay.
    expect(copyRootOf(workspace, "timeline")).toBeDefined();
    expect(
      [...copies.values()]
        .map(
          (id) =>
            (graph.getEntry(id) as { props: { label?: { value?: unknown } } })
              .props.label?.value,
        )
        .sort(),
    ).toEqual(Object.values(korean).sort());
  });
  it("shows a text the user wrote as written, even the library's English one on a Korean site, and keeps it when locked again", async () => {
    const { workspace } = await open("ko");
    const graph = workspace.runtime.graph;
    workspace.setLibraryUnlocked(true);
    const id = timelineCopies(workspace, ["Order placed"]).get("Order placed")!;
    const label = () => resolveCatalogNode(graph, id).props.label;
    // (Unwritten: the library's text in the site's language.)
    expect(
      (graph.getEntry(id) as { props: Record<string, unknown> }).props.label,
    ).toBeUndefined();
    expect(label()).toBe("주문 접수");
    // The panel: the library's text, not the user's (no own value to reset).
    const source = () => readPropSource(graph, { kind: "node", id }, "label");
    expect(source()).toMatchObject({ value: "주문 접수", source: "template" });
    expect(source().own).toBeUndefined();
    // (Only the library's own texts are a layer — no key the texts map inherits, `toString`.)
    expect(
      readPropSource(graph, { kind: "node", id }, "toString").source,
    ).not.toBe("template");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: { label: { kind: "set", value: "Order placed" } },
        label: "Label",
      }),
    );
    expect(label()).toBe("Order placed");
    // (Reset shows the library's text again.)
    expect(source()).toMatchObject({
      own: { kind: "set", value: "Order placed" },
      inherited: { value: "주문 접수", source: "template" },
    });
    workspace.setLibraryUnlocked(false);
    expect(copyRootOf(workspace, "timeline")).toBeDefined();
    expect(label()).toBe("Order placed");
  });
  it("keeps the shown text when a copy node of the unlocked origin is detached (Korean site)", async () => {
    const { workspace } = await open("ko");
    const graph = workspace.runtime.graph;
    workspace.setLibraryUnlocked(true);
    const id = timelineCopies(workspace, ["Order placed"]).get("Order placed")!;
    expect(resolveCatalogNode(graph, id).props.label).toBe("주문 접수");
    // (The texts shown — the instance's collapsed root record repeats its label, a detached node
    //  has no such record.)
    const shown = () => [...new Set(shownTexts(workspace, id))];
    const before = shown();
    workspace.execute(detachInstances({ ids: [id], newId: workspace.newId }));
    expect(graph.getEntry(id)).toMatchObject({ kind: "node" });
    expect(shown()).toEqual(before);
    // (사용자 결정 2026-12-07 — the detached node's untouched texts keep following the language:
    //  its own `label` and the Text child its `{label}` showed.)
    workspace.execute(setSiteSettings({ patch: { lang: "en" } }));
    expect(shown()).toContain("Order placed");
    expect(shown()).not.toContain("주문 접수");
  });
  it("a duplicate or a paste of a copy node keeps its untouched library text following the site's language (사용자 결정 2026-12-07)", async () => {
    const { workspace } = await open("ko");
    const graph = workspace.runtime.graph;
    workspace.setLibraryUnlocked(true);
    const id = timelineCopies(workspace, ["Order placed"]).get("Order placed")!;
    // (The library node the copy node stands for.)
    const source = catalogPartSource(graph.library, id);
    const duplicate = workspace.execute(
      duplicateNodes({ ids: [id], newId: workspace.newId }),
    ).plan.selectAfter![0] as NodeId;
    expect(duplicate).not.toBe(id);
    // (The copy's new id no longer names the library node: the copy names it, the text unwritten.)
    expect(graph.getEntry(duplicate)).toMatchObject({ textsOf: source });
    expect(
      (graph.getEntry(duplicate) as { props: Record<string, unknown> }).props
        .label,
    ).toBeUndefined();
    expect(resolveCatalogNode(graph, duplicate).props.label).toBe("주문 접수");
    // (A paste gives the nodes new ids, anywhere — the clipboard names the library node too.)
    const clipboard = copyNodes(graph.commandReader, [id]);
    const copied = clipboard.entries.find((entry) => entry.id === id) as {
      textsOf?: string;
      props: { label?: unknown };
    };
    expect(copied.props.label).toBeUndefined();
    expect(copied.textsOf).toBe(source);
    workspace.execute(setSiteSettings({ patch: { lang: "en" } }));
    expect(resolveCatalogNode(graph, duplicate).props.label).toBe(
      "Order placed",
    );
  });
});

/**
 * An AvatarGroup's `{label}` Text follows the instance's prop, so the origin keeps it and the instance
 * owns the avatars alone (`catalogOriginKeepsChild`) — before, the bound Text kept the whole slot the
 * template's and no avatar could be dragged.
 */
describe("AvatarGroup — the avatars are owned, the label is the origin's", () => {
  const kids = (workspace: CatalogWorkspace) => {
    const { root } = workspace;
    const group = [...root.canvasInputs.values()].find(
      (record) => root.typeOf(record) === "AvatarGroup",
    )!;
    return group.children.map((id) => root.canvasInputs.get(id)!);
  };
  const types = (workspace: CatalogWorkspace) =>
    kids(workspace).map((record) => workspace.root.typeOf(record));

  it("a placed one: Avatar × 3 nodes, then the label; an avatar moves past another", async () => {
    const { workspace, add } = await open();
    const id = add("AvatarGroup");
    const targets = kids(workspace).map(
      (record) => workspace.positionOfRecord(record.id)!.target,
    );
    expect(types(workspace)).toEqual(["Avatar", "Avatar", "Avatar", "Text"]);
    expect(targets.map((target) => target.kind)).toEqual([
      "node",
      "node",
      "node",
      "descendant",
    ]);
    const nodes = targets.flatMap((target) =>
      target.kind === "node" ? [target.id] : [],
    );
    const place = catalogPlaceAmong(
      workspace.runtime.graph,
      catalogListPlace(workspace.runtime.graph, nodes[0]!)!.parent,
      kids(workspace),
      (record) => workspace.positionOfRecord(record.id)?.target,
      // (Dropped after the label: the end of the avatars.)
      4,
      [nodes[0]!],
    );
    workspace.execute(
      moveNodes({ ids: [nodes[0]!], ...place, newId: workspace.newId }),
    );
    expect(kids(workspace).map((record) => record.sourceId)).toEqual([
      nodes[1],
      nodes[2],
      nodes[0],
      "lib:template:component-avatargroup__label",
    ]);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: { label: { kind: "set", value: "Crew" } },
      }),
    );
    expect(kids(workspace).at(-1)!.props.children).toBe("Crew");
    expect(types(workspace)).toEqual(["Avatar", "Avatar", "Avatar", "Text"]);
  });

  it("the Carousel's controls stay the origin's the same way", async () => {
    const { workspace, add } = await open();
    add("AvatarGroup");
    const { library } = workspace.runtime.graph;
    expect(
      catalogOriginKeepsChild(
        library,
        "lib:template:component-carousel",
        "lib:template:component-carousel__indicators",
      ),
    ).toBe(true);
    expect(
      catalogOriginKeepsChild(
        library,
        "lib:template:component-carousel",
        "lib:template:component-carousel__track",
      ),
    ).toBe(false);
  });
});

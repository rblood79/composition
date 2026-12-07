import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  CatalogGraph,
  ownedChildren,
} from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  copyNodes,
  detachInstances,
  duplicateNodes,
  setFields,
  setLibraryDefault,
  setSiteSettings,
  unlockOrigin,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  CatalogLibrary,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { resolveCatalogNode } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { readPropSource } from "../../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 사용자 결정 2026-12-07: an origin's default text the user has not edited follows the site's
 * language — the nodes a placed origin owns too (its root slot's contents · its fixed parts), not
 * only its template positions. A text the user wrote stays as written. The owned node keeps its
 * library node (`NodeEntry.textsOf`) and leaves the translated texts unwritten, as an unlocked
 * origin's copy does (`catalogCopyProps`).
 */
const PROJECT = "project:project:owned-texts" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;
const TYPES = [
  "EventCalendar",
  "Pagination",
  "StepList",
  "Timeline",
  "FilterBar",
  "Stepper",
  "Gantt",
] as const;

const options = async () => ({
  engine: await nodeLayoutEngine(),
  viewport: { width: 1920, height: 1080 },
  autosaveSchedule: () => {},
});

async function open(lang: string, storage?: CatalogStorage) {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: PROJECT,
    name: "Texts",
  });
  const project = document.entries[PROJECT];
  if (project?.kind === "project") project.site = { lang };
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    storage ?? new CatalogStorage(indexedDB, `owned-texts-${Math.random()}`),
    await options(),
  );
  const add = (type: string) => {
    workspace.session.select([]);
    const command = catalogPaletteInsertCommand(hostOf(workspace), type);
    if (!command) throw new Error(`no place for ${type}`);
    return workspace.execute(command).plan.selectAfter![0] as NodeId;
  };
  return { workspace, add, library };
}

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

const TEXT_KEYS = /^(label|children|aria-label|field|comparison)$/;

/** The texts a node shows (resolved), down its records. */
function shownTexts(workspace: CatalogWorkspace, id: NodeId): string[] {
  const out: string[] = [];
  const walk = (record: ReturnType<typeof resolveCatalogNode>) => {
    for (const [key, value] of Object.entries(record.props))
      if (TEXT_KEYS.test(key) && typeof value === "string" && value)
        out.push(`${key}=${value}`);
    record.children.forEach(walk);
  };
  walk(resolveCatalogNode(workspace.runtime.graph, id));
  return out;
}

/** The texts the Canvas draws (the composition root's records), in one sorted list. */
function canvasTexts(workspace: CatalogWorkspace): string[] {
  const out: string[] = [];
  for (const record of workspace.root.canvasInputs.values())
    for (const [key, value] of Object.entries(record.props))
      if (TEXT_KEYS.test(key) && typeof value === "string" && value)
        out.push(`${key}=${value}`);
  return out.sort();
}

/** A placed node and the nodes it owns. */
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

/** The owned node whose library node shows `english` as its `label`. */
function ownedWithLabel(
  workspace: CatalogWorkspace,
  library: CatalogLibrary,
  rootId: NodeId,
  english: string,
): NodeEntry {
  for (const entry of ownedNodes(workspace, rootId)) {
    const source =
      typeof entry.textsOf === "string"
        ? library.templates.get(entry.textsOf)
        : undefined;
    if (source?.props.label === english) return entry;
  }
  throw new Error(`no owned node with the library label ${english}`);
}

describe("an owned origin node's untouched texts follow the site's language", () => {
  it.each([
    ["en", "ko"],
    ["ko", "en"],
  ])(
    "placed in %s, switched to %s: every text shows as placed in the new language",
    async (from, to) => {
      const placed = await open(from);
      const fresh = await open(to);
      const pairs = TYPES.map((type) => [placed.add(type), fresh.add(type)]);
      placed.workspace.execute(setSiteSettings({ patch: { lang: to } }));
      for (const [id, want] of pairs)
        expect(shownTexts(placed.workspace, id!)).toEqual(
          shownTexts(fresh.workspace, want!),
        );
      // The Canvas draws the same texts — the words of the new language.
      const drawn = canvasTexts(placed.workspace);
      expect(drawn).toEqual(canvasTexts(fresh.workspace));
      const [today, create] =
        to === "ko" ? ["오늘", "일정 만들기"] : ["Today", "Create event"];
      expect(drawn).toContain(`children=${today}`);
      expect(drawn).toContain(`children=${create}`);
      expect(drawn).not.toContain(`children=${to === "ko" ? "Today" : "오늘"}`);
    },
    120_000,
  );

  // (사용자 요청 2026-12-07: the Cascader's search box — a SearchField origin's instance — showed
  //  「Search...」 on a ko site; the SearchField origin's own texts follow the language too.)
  it("a Cascader's search box and a placed SearchField show their texts in the site's language", async () => {
    // (The placeholders a node shows, down its records, and its own label.)
    const texts = (workspace: CatalogWorkspace, id: NodeId) => {
      const out = new Set<string>();
      const walk = (record: ReturnType<typeof resolveCatalogNode>) => {
        const value = record.props.placeholder;
        if (typeof value === "string" && value) out.add(value);
        record.children.forEach(walk);
      };
      const root = resolveCatalogNode(workspace.runtime.graph, id);
      walk(root);
      return [String(root.props.label), ...[...out].sort()];
    };
    const { workspace, add } = await open("en");
    const cascader = add("Cascader");
    const search = add("SearchField");
    expect(texts(workspace, cascader)).toEqual([
      "Category",
      "Choose an option...",
      "Search...",
    ]);
    expect(texts(workspace, search)).toEqual(["Search", "Search..."]);
    workspace.execute(setSiteSettings({ patch: { lang: "ko" } }));
    expect(texts(workspace, cascader)).toEqual([
      "Category",
      "검색...",
      "옵션 선택...",
    ]);
    expect(texts(workspace, search)).toEqual(["검색", "검색..."]);
  });

  // (Codex 종료 리뷰 2026-12-07: on a ko site a detached or unlocked SearchField kept 「Search」.)
  it.each(["detach", "unlock"] as const)(
    "a ko site's SearchField keeps 검색 · 검색... after %s",
    async (how) => {
      const shown = (workspace: CatalogWorkspace, id: NodeId) => {
        const out = new Set<string>();
        const walk = (record: ReturnType<typeof resolveCatalogNode>) => {
          for (const key of ["label", "placeholder"]) {
            const value = record.props[key];
            if (typeof value === "string" && value) out.add(value);
          }
          record.children.forEach(walk);
        };
        walk(resolveCatalogNode(workspace.runtime.graph, id));
        return [...out].sort();
      };
      const { workspace, add } = await open("ko");
      const search = add("SearchField");
      expect(shown(workspace, search)).toEqual(["검색", "검색..."]);
      if (how === "detach")
        workspace.execute(
          detachInstances({ ids: [search], newId: workspace.newId }),
        );
      else
        workspace.execute(
          unlockOrigin({
            definitionId: "lib:definition:origin-component-searchfield",
            newId: workspace.newId,
          }),
        );
      expect(shown(workspace, search)).toEqual(["검색", "검색..."]);
      workspace.execute(setSiteSettings({ patch: { lang: "en" } }));
      expect(shown(workspace, search)).toEqual(["Search", "Search..."]);
    },
  );

  // (Codex 종료 리뷰 2026-12-07: a placeholder the user set on the origin in Library stays when
  //  detached — it is not the origin's text, so no translation takes its place.)
  it("a detached SearchField keeps the placeholder set in Library", async () => {
    const { workspace, add } = await open("ko");
    workspace.execute(
      setLibraryDefault({
        definitionId: "lib:definition:origin-component-searchfield",
        scope: "defaults",
        key: "placeholder",
        write: { kind: "set", value: "Find a page" },
        newId: workspace.newId,
      }),
    );
    const search = add("SearchField");
    const placeholders = () => {
      const out = new Set<string>();
      const walk = (record: ReturnType<typeof resolveCatalogNode>) => {
        const value = record.props.placeholder;
        // (The text box's — the field root's own `placeholder` is not drawn.)
        if (typeof value === "string" && value && !record.children.length)
          out.add(value);
        record.children.forEach(walk);
      };
      walk(resolveCatalogNode(workspace.runtime.graph, search));
      return [...out];
    };
    expect(placeholders()).toEqual(["Find a page"]);
    workspace.execute(
      detachInstances({ ids: [search], newId: workspace.newId }),
    );
    expect(placeholders()).toEqual(["Find a page"]);
  });

  it("a ko site's detached Cascader keeps its search box's 검색...", async () => {
    const placeholders = (workspace: CatalogWorkspace, id: NodeId) => {
      const out = new Set<string>();
      const walk = (record: ReturnType<typeof resolveCatalogNode>) => {
        const value = record.props.placeholder;
        if (typeof value === "string" && value) out.add(value);
        record.children.forEach(walk);
      };
      walk(resolveCatalogNode(workspace.runtime.graph, id));
      return [...out].sort();
    };
    const { workspace, add } = await open("ko");
    const cascader = add("Cascader");
    workspace.execute(
      detachInstances({ ids: [cascader], newId: workspace.newId }),
    );
    expect(placeholders(workspace, cascader)).toEqual([
      "검색...",
      "옵션 선택...",
    ]);
    workspace.execute(setSiteSettings({ patch: { lang: "en" } }));
    expect(placeholders(workspace, cascader)).toEqual([
      "Choose an option...",
      "Search...",
    ]);
  });

  it("writes no translated text into the owned nodes — they name their library node", async () => {
    const { workspace, add, library } = await open("en");
    const calendar = add("EventCalendar");
    const today = ownedWithLabel(workspace, library, calendar, "Today");
    expect(today.props.label).toBeUndefined();
    expect(today.textsOf).toBe("lib:template:component-eventcalendar__today");
  });

  it("keeps a text the user edited and lets the others follow; a reset follows again", async () => {
    const { workspace, add, library } = await open("en");
    const graph = workspace.runtime.graph;
    const calendar = add("EventCalendar");
    const today = ownedWithLabel(workspace, library, calendar, "Today").id;
    const create = ownedWithLabel(
      workspace,
      library,
      calendar,
      "Create event",
    ).id;
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: today }],
        props: { label: { kind: "set", value: "Now" } },
        label: "Label",
      }),
    );
    workspace.execute(setSiteSettings({ patch: { lang: "ko" } }));
    expect(resolveCatalogNode(graph, today).props.label).toBe("Now");
    expect(resolveCatalogNode(graph, create).props.label).toBe("일정 만들기");
    // The panel shows the library text as what a reset goes back to.
    const source = readPropSource(graph, { kind: "node", id: create }, "label");
    expect(source.own).toBeUndefined();
    expect(source).toMatchObject({
      value: "일정 만들기",
      source: "template",
      inherited: { value: "일정 만들기" },
    });
    // Reset: the text follows the language again.
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: today }],
        props: { label: { kind: "remove" } },
        label: "Label",
      }),
    );
    expect(resolveCatalogNode(graph, today).props.label).toBe("오늘");
  });

  it("undo · redo of the language switch take the untouched texts with them", async () => {
    const { workspace, add } = await open("en");
    const pagination = add("Pagination");
    const english = shownTexts(workspace, pagination);
    workspace.execute(setSiteSettings({ patch: { lang: "ko" } }));
    const korean = shownTexts(workspace, pagination);
    expect(korean).not.toEqual(english);
    workspace.runtime.undo();
    expect(shownTexts(workspace, pagination)).toEqual(english);
    workspace.runtime.redo();
    expect(shownTexts(workspace, pagination)).toEqual(korean);
  });

  it("keeps the link through a reload", async () => {
    const storage = new CatalogStorage(
      indexedDB,
      `owned-texts-reload-${Math.random()}`,
    );
    const { workspace, add, library } = await open("en", storage);
    await storage.create(workspace.runtime.graph.exportDocument(), library);
    const timeline = add("Timeline");
    // (A detached Button: its inner Text names the Button's library label — the map form.)
    const calendar = add("EventCalendar");
    const today = ownedWithLabel(workspace, library, calendar, "Today").id;
    workspace.execute(
      detachInstances({ ids: [today], newId: workspace.newId }),
    );
    await workspace.runtime.save();
    workspace.dispose();
    const reopened = new CatalogWorkspace(
      new CatalogGraph(await storage.load(PROJECT, library), library),
      storage,
      await options(),
    );
    reopened.execute(setSiteSettings({ patch: { lang: "ko" } }));
    expect(shownTexts(reopened, timeline)).toContain("label=주문 접수");
    expect(shownTexts(reopened, today)).toContain("children=오늘");
    expect(shownTexts(reopened, today)).not.toContain("children=Today");
  });

  it("a duplicate · a paste · a detach keep following the language", async () => {
    const { workspace, add, library } = await open("en");
    const graph = workspace.runtime.graph;
    const calendar = add("EventCalendar");
    const today = ownedWithLabel(workspace, library, calendar, "Today").id;
    const duplicate = workspace.execute(
      duplicateNodes({ ids: [today], newId: workspace.newId }),
    ).plan.selectAfter![0] as NodeId;
    const clipboard = copyNodes(graph.commandReader, [today]);
    const copied = clipboard.entries.find(
      (entry) => entry.id === today,
    ) as NodeEntry;
    expect(copied.props.label).toBeUndefined();
    expect(copied.textsOf).toBe("lib:template:component-eventcalendar__today");
    // (Detach: the placed Pagination becomes plain nodes — its owned texts stay linked.)
    const pagination = add("Pagination");
    workspace.execute(
      detachInstances({ ids: [pagination], newId: workspace.newId }),
    );
    workspace.execute(setSiteSettings({ patch: { lang: "ko" } }));
    expect(resolveCatalogNode(graph, duplicate).props.label).toBe("오늘");
    // (What the Pagination draws: its step button's word Text, not only the button's label.)
    expect(shownTexts(workspace, pagination)).toContain("children=이전");
    expect(shownTexts(workspace, pagination)).not.toContain(
      "children=Previous",
    );
  });

  it("a detached component's inner Text its untouched text flows to keeps following; an edit stays (사용자 결정 2026-12-07)", async () => {
    const { workspace, add, library } = await open("en");
    const graph = workspace.runtime.graph;
    const calendar = add("EventCalendar");
    const today = ownedWithLabel(workspace, library, calendar, "Today").id;
    const create = ownedWithLabel(
      workspace,
      library,
      calendar,
      "Create event",
    ).id;
    // (The Button origin's Text takes `{label}`: detached, it is the Button's own node.)
    workspace.execute(
      detachInstances({ ids: [today, create], newId: workspace.newId }),
    );
    const textOf = (id: NodeId) => {
      const entry = graph.getEntry(id) as NodeEntry;
      const text = entry.children
        .map((child) => graph.getEntry(child) as NodeEntry)
        .find((child) => child.definitionId === "lib:definition:text");
      if (!text) throw new Error(`${id} has no Text child`);
      return text;
    };
    // The Text names the library text it shows, unwritten.
    expect(textOf(today).props.children).toBeUndefined();
    expect(resolveCatalogNode(graph, textOf(today).id).props.children).toBe(
      "Today",
    );
    workspace.execute(setSiteSettings({ patch: { lang: "ko" } }));
    expect(resolveCatalogNode(graph, textOf(today).id).props.children).toBe(
      "오늘",
    );
    expect(canvasTexts(workspace)).toContain("children=오늘");
    expect(canvasTexts(workspace)).not.toContain("children=Today");
    // An edit of the Text is the user's: it stays; the other detached Button follows.
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: textOf(today).id }],
        props: { children: { kind: "set", value: "지금" } },
        label: "Text",
      }),
    );
    workspace.execute(setSiteSettings({ patch: { lang: "en" } }));
    expect(resolveCatalogNode(graph, textOf(today).id).props.children).toBe(
      "지금",
    );
    expect(resolveCatalogNode(graph, textOf(create).id).props.children).toBe(
      "Create event",
    );
    // Undo the language · redo it.
    workspace.runtime.undo();
    expect(resolveCatalogNode(graph, textOf(create).id).props.children).toBe(
      "일정 만들기",
    );
    workspace.runtime.redo();
    expect(resolveCatalogNode(graph, textOf(create).id).props.children).toBe(
      "Create event",
    );
  });
});

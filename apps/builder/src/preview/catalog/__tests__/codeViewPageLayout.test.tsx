import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyLayout,
  createLayout,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  NodeEntry,
  NodeId,
  PageEntry,
  ProjectEntry,
  TemplateId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { BODY, HOME, edit, openAdr296 } from "./support/adr296Harness";

/** A page with a layout: its file holds the page's own content — the layout's slot fills. */
afterEach(() => vi.restoreAllMocks());

const nodeId = (key: string) => `project:node:${key}` as NodeId;
const node = (key: string, definitionId: string, children: NodeId[] = []) =>
  ({
    kind: "node",
    id: nodeId(key),
    definitionId,
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }) as unknown as NodeEntry;

async function open(slotPath?: "aside") {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr296();
  const frame = catalogPaletteDefinitionId(h.graph().library, "frame");
  const bodyDefinition = h.node(BODY).definitionId;
  const shell = node("shell", bodyDefinition, [
    nodeId("content"),
    nodeId("aside"),
  ]);
  const content = {
    ...node("content", frame),
    slot: { name: "content", required: false },
  } as NodeEntry;
  const aside = {
    ...node("aside", frame),
    slot: { name: "aside", required: false },
  } as NodeEntry;
  const layout = createLayout({
    name: "Shell",
    entries: [shell, content, aside],
    rootId: nodeId("shell"),
    newId: h.workspace.newId,
  });
  h.run(layout);
  const project = h.graph().getEntry(h.graph().projectId) as ProjectEntry;
  const definitionId = project.definitionIds.at(-1)!;
  const apply = () =>
    h.run(
      applyLayout({
        pageId: HOME,
        definitionId,
        newId: h.workspace.newId,
        ...(slotPath
          ? {
              slotPath: [
                nodeId("shell"),
                nodeId(slotPath),
              ] as unknown as TemplateId[],
            }
          : {}),
      }),
    );
  const fills = () =>
    (
      h
        .graph()
        .getEntry(
          (h.graph().getEntry(HOME) as PageEntry).children[0]!,
        ) as NodeEntry
    ).descendantOverrides.flatMap((item) =>
      item.kind === "fillSlot"
        ? [[item.address.templatePath.at(-1), item.childIds] as const]
        : [],
    );
  return { h, apply, fills };
}

describe("code view — a page with a layout", () => {
  it("the page file keeps the page's content, and reads it back", async () => {
    const { h, apply, fills } = await open();
    h.add("Text", { children: "Hello" });
    apply();
    const code = h.code();
    expect(code).toMatch(/<>\n[\s\S]*<Text[^>]*>Hello<\/Text>\n[\s\S]*<\/>/);
    const before = JSON.stringify(fills());
    expect(h.apply(code).rejected).toEqual([]);
    expect(JSON.stringify(fills())).toBe(before);
    expect(h.apply(edit(code, "Hello", "Bye")).rejected).toEqual([]);
    expect(h.code()).toContain("Bye");
  });

  it("an element added in the code goes to the content slot", async () => {
    const { h, apply, fills } = await open();
    apply();
    const result = h.apply(
      h.code().replace("<>\n", "<>\n      <Text>New</Text>\n"),
    );
    expect(result.rejected).toEqual([]);
    expect(h.node(BODY).children).toEqual([]);
    expect(fills().map(([slot, ids]) => [slot, ids.length])).toEqual([
      [nodeId("content"), 1],
    ]);
    expect(h.code()).toContain("<Text>New</Text>");
  });

  it("content in another slot is written as that slot", async () => {
    const { h, apply } = await open("aside");
    h.add("Text", { children: "Side" });
    apply();
    const code = h.code();
    expect(code).toMatch(
      /<Slot name="[^"]*aside[^"]*">[\s\S]*Side[\s\S]*<\/Slot>/,
    );
    expect(h.apply(code).rejected).toEqual([]);
    expect(h.apply(edit(code, "Side", "Edge")).rejected).toEqual([]);
    expect(h.code()).toContain("Edge");
  });

  it("a body with its own props is `<Page …>` around the same content", async () => {
    const { h, apply, fills } = await open();
    h.add("Text", { children: "Hello" });
    h.declare(BODY, { isDisabled: true });
    apply();
    const code = h.code();
    expect(code).toMatch(
      /<Page isDisabled=\{true\}>\n[\s\S]*Hello[\s\S]*<\/Page>/,
    );
    const before = JSON.stringify(fills());
    expect(h.apply(code).rejected).toEqual([]);
    expect(JSON.stringify(fills())).toBe(before);
    expect(h.apply(edit(code, "Hello", "Bye")).rejected).toEqual([]);
    expect(h.code()).toContain("Bye");
  });
});

import { act } from "@testing-library/react";
import { expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * A frame's `locale` (S2 `Provider`) puts `lang` on its element. It changes no font (ADR-356 사용자 결정 3): the
 * Text inside draws the document font in every language — the Canvas record carries the language to shape
 * in (`fontLocale`), the DOM the `lang`, and neither names a face of another server.
 */
it("a Text inside a ja-JP frame keeps the document font — its language follows the frame in the Canvas record and the DOM", async () => {
  const library = await buildCodeCatalogLibrary();
  const h = await openAdr280Preview(["frame"]);
  const [frame] = h.ids as [NodeId];
  const text = "project:node:ja-text" as NodeId;
  act(() => {
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: frame },
        entries: [
          {
            kind: "node",
            id: text,
            definitionId: catalogPaletteDefinitionId(library, "Text"),
            children: [],
            props: { children: { kind: "set", value: "日本語" } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [text],
        newId: h.workspace.newId,
      }),
    );
  });
  h.flush();
  const inherited = () =>
    [...h.workspace.root.canvasInputs.values()].find(
      (record) => record.sourceId === text,
    )!.inheritedText;
  const dom = () => h.element(text)!;
  const font = () => [inherited()?.fontFamily, dom().style.fontFamily];
  const before = font();
  expect(before.join()).not.toMatch(/adobe-clean/);
  for (const locale of ["ja-JP", "zh-TW"]) {
    h.declare(frame, { locale });
    expect(font()).toEqual(before);
    expect(inherited()?.fontLocale).toBe(locale);
    expect(dom().closest("[lang]")!.getAttribute("lang")).toBe(locale);
  }
  h.view.unmount();
});

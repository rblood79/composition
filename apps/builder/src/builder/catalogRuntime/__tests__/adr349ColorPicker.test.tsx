// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const body = "project:node:home-body" as NodeId;
const picker = "project:node:picker" as NodeId;
const set = (value: string) => ({ kind: "set" as const, value });

afterEach(cleanup);

describe("ADR-349 ColorPicker", () => {
  it("uses its shared initial color in the Canvas and DOM, and restores it on undo", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:shared-picker" as EntryId<"project">,
          name: "Shared picker",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, "adr349-shared-picker"),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1200, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    try {
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id: picker,
              definitionId:
                "lib:definition:origin-component-colorpicker--shared" as LibraryDefinitionId,
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [picker],
          newId: workspace.newId,
        }),
      );
      const root = workspace.root;
      const pickerRecordId = root.recordsOfSource(picker)[0]!;
      const tree = render(<>{renderCatalogDom(root, pickerRecordId)}</>);
      const currentColor = () =>
        tree.container
          .querySelector<HTMLInputElement>(".react-aria-ColorField input")
          ?.value.toLowerCase();
      const canvasColor = () =>
        [...root.canvasInputs.values()].find(
          (node) =>
            root.typeOf(node) === "Input" && node.derivedProps?._inputHasValue,
        )?.derivedProps?.placeholder;
      expect(currentColor()).toBe("#3b82f6");
      expect(canvasColor()).toBe("#3B82F6");
      act(() => {
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: picker }],
            props: { defaultValue: set("#aa3300") },
          }),
        );
      });
      tree.rerender(<>{renderCatalogDom(root, pickerRecordId)}</>);
      expect(currentColor()).toBe("#aa3300");
      expect(canvasColor()).toBe("#AA3300");
      const reopened = new CatalogGraph(
        workspace.runtime.graph.exportDocument(),
        library,
      );
      expect(reopened.exportDocument().entries[picker]).toMatchObject({
        props: { defaultValue: set("#aa3300") },
      });
      act(() => {
        workspace.undo();
      });
      tree.rerender(<>{renderCatalogDom(root, pickerRecordId)}</>);
      expect(currentColor()).toBe("#3b82f6");
      expect(canvasColor()).toBe("#3B82F6");
    } finally {
      act(() => {
        workspace.dispose();
      });
    }
  });
});

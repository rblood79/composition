import "fake-indexeddb/auto";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import {
  composeCommands,
  insertNodes,
  moveNodes,
  setFields,
} from "../../../../../../../../packages/shared/src/catalog/commands";
import { I18nProvider } from "@/i18n";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import {
  CatalogWorkspaceProvider,
  useCatalogSession,
} from "@/builder/catalogRuntime/react";
import {
  catalogItemSelectionCommands,
  catalogPickerSelectionOwner,
} from "@/builder/catalogRuntime/singleSelection";
import { nodeLayoutEngine } from "@/builder/catalogRuntime/__tests__/support/nodeLayoutEngine";
import { CATALOG_FIELD_VALUE_SOURCE } from "../catalogFieldValueSource";
import { CatalogSelectedTargetProvider } from "../catalogSelectedTarget";

const BODY = "project:node:home-body" as NodeId;
const FIRST = "project:node:first" as NodeId;
const SECOND = "project:node:second" as NodeId;
const opened: CatalogWorkspace[] = [];

async function open(type = "Text") {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:selected-target" as EntryId<"project">,
        name: "Selected target",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `selected-target-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  opened.push(workspace);
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [FIRST, SECOND].map((id, index): NodeEntry => ({
        kind: "node",
        id,
        definitionId: catalogPaletteDefinitionId(library, type),
        children: [],
        props:
          type === "Text"
            ? {
                children: {
                  kind: "set",
                  value: index === 0 ? "First" : "Second",
                },
              }
            : { isOpen: { kind: "set", value: true } },
        visual: {},
        sizing: {},
        descendantOverrides: [],
      })),
      rootIds: [FIRST, SECOND],
      newId: workspace.newId,
    }),
  );
  return workspace;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const workspace of opened.splice(0)) workspace.dispose();
});

function Value({
  identity,
  name,
  prop = "children",
  rendered,
}: {
  identity: string;
  name: string;
  prop?: string;
  rendered?: () => void;
}) {
  const value = CATALOG_FIELD_VALUE_SOURCE.useValue(
    identity,
    "semantic",
    prop,
    undefined,
  );
  rendered?.();
  return <output data-testid={name}>{String(value)}</output>;
}

describe("Properties selected target context", () => {
  it("keeps field subscriptions and an identity-mismatched fallback through reorder, root replacement, selection changes and Undo", async () => {
    const workspace = await open();
    const first = workspace.root.recordsOfSource(FIRST)[0]!;
    const second = workspace.root.recordsOfSource(SECOND)[0]!;
    workspace.selectRecords([first]);
    const selectedRenders = vi.fn();
    const otherRenders = vi.fn();
    function Selection() {
      const selected = useCatalogSession((state) => state.selection)[0]!;
      return (
        <CatalogSelectedTargetProvider
          identity={selected.identity}
          target={selected.target}
        >
          <Value
            identity={selected.identity}
            name="selected"
            rendered={selectedRenders}
          />
          <Value
            identity={selected.identity === first ? second : first}
            name="other"
            rendered={otherRenders}
          />
        </CatalogSelectedTargetProvider>
      );
    }
    const { getByTestId } = render(
      <I18nProvider>
        <CatalogWorkspaceProvider workspace={workspace}>
          <Selection />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    expect(getByTestId("selected").textContent).toBe("First");
    expect(getByTestId("other").textContent).toBe("Second");
    const otherBefore = otherRenders.mock.calls.length;
    act(() => {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: FIRST }],
          props: { children: { kind: "set", value: "Edited" } },
        }),
      );
    });
    expect(getByTestId("selected").textContent).toBe("Edited");
    expect(otherRenders).toHaveBeenCalledTimes(otherBefore);
    act(() => {
      workspace.execute(
        moveNodes({
          ids: [SECOND],
          parent: { kind: "node", id: BODY },
          index: 0,
          newId: workspace.newId,
        }),
      );
    });
    expect(getByTestId("selected").textContent).toBe("Second");
    expect(getByTestId("other").textContent).toBe("Edited");
    const previousRoot = workspace.root;
    act(() => {
      workspace.setDevicePixelRatio(2);
    });
    expect(workspace.root).not.toBe(previousRoot);
    expect(getByTestId("selected").textContent).toBe("Second");
    act(() => {
      workspace.selectRecords([first]);
    });
    expect(getByTestId("selected").textContent).toBe("Edited");
    expect(getByTestId("other").textContent).toBe("Second");
    act(() => {
      workspace.undo();
      workspace.undo();
    });
    expect(getByTestId("selected").textContent).toBe("First");
    expect(getByTestId("other").textContent).toBe("Second");
  });

  it("keeps external readers working and resolves a picker selection Checkbox through its option owner", async () => {
    const workspace = await open("Select");
    const checkbox = [...workspace.root.canvasInputs.values()].find(
      (record) =>
        workspace.root.typeOf(record) === "Checkbox" &&
        catalogPickerSelectionOwner(workspace, record.id),
    )!;
    expect(checkbox).toBeDefined();
    const owner = catalogPickerSelectionOwner(workspace, checkbox.id)!;
    const clear = catalogItemSelectionCommands(workspace, owner.id, false);
    if (clear.length)
      workspace.execute(() =>
        composeCommands(workspace.runtime.graph, "Clear selection", clear),
      );
    const target = workspace.positionOfRecord(checkbox.id)!.target;
    const item = vi.spyOn(workspace, "itemOfRecord");
    const { getByTestId } = render(
      <I18nProvider>
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogSelectedTargetProvider identity={checkbox.id} target={target}>
            <Value identity={checkbox.id} name="context" prop="isSelected" />
          </CatalogSelectedTargetProvider>
          <Value identity={checkbox.id} name="external" prop="isSelected" />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    expect(item.mock.calls.some(([identity]) => identity === owner.id)).toBe(
      true,
    );
    expect(getByTestId("context").textContent).toBe(
      getByTestId("external").textContent,
    );
    expect(getByTestId("context").textContent).toBe("false");
    act(() => {
      workspace.execute(() =>
        composeCommands(
          workspace.runtime.graph,
          "Select option",
          catalogItemSelectionCommands(workspace, owner.id, true),
        ),
      );
    });
    expect(getByTestId("context").textContent).toBe("true");
    expect(getByTestId("external").textContent).toBe("true");
    act(() => {
      workspace.setDevicePixelRatio(2);
    });
    expect(getByTestId("context").textContent).toBe("true");
    act(() => {
      workspace.undo();
    });
    expect(getByTestId("context").textContent).toBe(
      getByTestId("external").textContent,
    );
    expect(getByTestId("context").textContent).toBe("false");
  });
});

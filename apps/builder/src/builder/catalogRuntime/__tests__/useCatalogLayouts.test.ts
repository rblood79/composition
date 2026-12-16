// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { openAdr296 } from "../../../preview/catalog/__tests__/support/adr296Harness";
import {
  deleteLayout,
  renameDefinition,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogNewLayoutCommand } from "../layouts";
import { useCatalogLayouts } from "../useCatalogLayouts";

it("layout list skips definition reads on unrelated leaf edits and follows history and workspace changes", async () => {
  const h = await openAdr296();
  const other = await openAdr296();
  const { workspace } = h;
  const text = h.add("Text", { children: "Hello" });
  const add = (name: string) =>
    workspace.execute(catalogNewLayoutCommand(name, workspace.newId));
  for (let i = 0; i < 12; i++) add("L" + i);
  const { result, rerender, unmount } = renderHook(useCatalogLayouts, {
    initialProps: workspace,
  });
  const entries = vi.spyOn(h.graph(), "getEntry");
  try {
    const initial = result.current;
    expect(initial).toHaveLength(12);
    for (let i = 0; i < 5; i++)
      act(() => {
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: text }],
            props: { children: { kind: "set", value: "Edit " + i } },
          }),
        );
      });
    expect(
      entries.mock.calls.filter(([key]) =>
        key.startsWith("project:definition:"),
      ),
    ).toHaveLength(0);
    expect(result.current).toBe(initial);
    const names = () => result.current.map((item) => item.name);
    act(() => {
      add("New");
    });
    const id = result.current.at(-1)!.id;
    expect(names().at(-1)).toBe("New");
    act(() => {
      workspace.execute(
        renameDefinition({ id, name: "Renamed", label: "Rename layout" }),
      );
    });
    expect(names().at(-1)).toBe("Renamed");
    act(() => {
      workspace.execute(deleteLayout({ definitionId: id }));
    });
    expect(result.current).toEqual(initial);
    act(() => {
      workspace.undo();
    });
    expect(names().at(-1)).toBe("Renamed");
    act(() => {
      workspace.redo();
    });
    expect(result.current).toEqual(initial);
    rerender(other.workspace);
    expect(result.current).toEqual([]);
  } finally {
    entries.mockRestore();
    unmount();
    workspace.dispose();
    other.workspace.dispose();
  }
});

import "fake-indexeddb/auto";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeId,
  RichText,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../../../packages/shared/src/catalog/commands";
import { CatalogTextEditor } from "../CatalogTextEditor";
import { newCatalogProjectDocument } from "../../../../catalogRuntime/project";
import { CatalogStorage } from "../../../../catalogRuntime/storage";
import { CatalogWorkspace } from "../../../../catalogRuntime/workspace";
import { nodeLayoutEngine } from "../../../../catalogRuntime/__tests__/support/nodeLayoutEngine";
import { useToastStore } from "../../../../stores/toast";

/**
 * 편집기 파일 (ProseMirror chunk) 을 받지 못해도 편집은 이어진다 — 쓰던 입력 칸이 초점 · 글자째 남고, 서식 있는 글은 읽기
 * 전용으로 남아 까닭을 알린다. (수정 전: Builder 화면 전체가 사라졌다 — 2026-12-30 production 재현.)
 */
vi.mock("../textEditor/EditorField", () => {
  throw new Error("offline");
});
const PROJECT = "project:project:text" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;
const HEADING = "project:node:title" as NodeId;
const allocator = () => {
  let next = 0;
  return <K extends EntryKind>(kind: K) =>
    `project:${kind}:t${++next}` as EntryId<K>;
};

async function open(value: string | RichText = "Hello") {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: PROJECT, name: "Text" }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr248-phase4e-text-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: HEADING,
          definitionId: "lib:definition:heading",
          children: [],
          props: { children: { kind: "set", value } },
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [HEADING],
      newId: allocator(),
    }),
  );
  const record = workspace.root.recordsOfSource(HEADING)[0];
  const box = { x: 10, y: 20, width: 200, height: 40 };
  const view = render(
    <CatalogTextEditor workspace={workspace} boundsOf={() => box} />,
  );
  const field = () =>
    view.queryByTestId("catalog-text-editor") as HTMLTextAreaElement | null;
  const text = () => {
    const entry = workspace.runtime.graph.getEntry(HEADING);
    return entry?.kind === "node" ? entry.props.children : undefined;
  };
  return { workspace, record, field, text };
}

afterEach(() => {
  vi.restoreAllMocks();
  useToastStore.setState({ toasts: [] });
});

describe("CatalogTextEditor — 편집기 파일을 받지 못했을 때", () => {
  it("일반 글자는 같은 입력 칸에서 초점째 이어 쓰고 저장한다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { workspace, record, field, text } = await open();
    act(() => workspace.session.startTextEdit(workspace.itemOfRecord(record)!));
    const typed = field()!;
    fireEvent.change(typed, { target: { value: "Typed" } });
    await waitFor(() => expect(warn).toHaveBeenCalled());
    await act(async () => {});
    expect(field()).toBe(typed);
    expect(document.activeElement).toBe(typed);
    expect(typed.value).toBe("Typed");
    expect(useToastStore.getState().toasts).toEqual([]);
    fireEvent.change(typed, { target: { value: "Typed more" } });
    fireEvent.keyDown(typed, { key: "Enter", metaKey: true });
    expect(field()).toBeNull();
    expect(text()).toEqual({ kind: "set", value: "Typed more" });
  });

  it("서식 있는 글은 읽기 전용으로 남고 까닭을 알린다 — 원본은 그대로다", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const value: RichText = {
      kind: "text",
      runs: [{ text: "a " }, { text: "BIG", marks: { fontWeight: 700 } }],
    };
    const { workspace, record, field, text } = await open(value);
    act(() => workspace.session.startTextEdit(workspace.itemOfRecord(record)!));
    const shown = field()!;
    expect(shown.getAttribute("aria-busy")).toBe("true");
    await waitFor(() =>
      expect(field()!.getAttribute("aria-busy")).toBe("false"),
    );
    expect(field()).toBe(shown);
    expect(shown.textContent).toBe("a BIG");
    expect(
      useToastStore.getState().toasts.map((toast) => toast.messageKey),
    ).toEqual(["canvas.textEditorFailed"]);
    fireEvent.keyDown(shown, { key: "Escape" });
    expect(field()).toBeNull();
    expect(text()).toEqual({ kind: "set", value });
  });
});

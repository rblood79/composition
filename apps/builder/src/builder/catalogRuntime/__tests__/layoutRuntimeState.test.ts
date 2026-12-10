/**
 * 레이아웃의 노드는 페이지마다 다른 record 다 — runtime 값은 레이아웃 위치로 이어진다
 * (사용자 보고 2026-12-10: 2차 메뉴를 누르면 이동하면서 트리가 닫혔다).
 */
import { describe, expect, it } from "vitest";
import { CatalogPreviewInteractions } from "../../../../../../packages/shared/src/catalog/runtime/catalogPreviewInteractions";
import { CatalogPreviewSession } from "../../../../../../packages/shared/src/catalog/runtime/catalogPreviewSession";

const LAYOUT = "project:definition:layout";
const record = (body: string, node: string, ruleId: string) => ({
  id: `${body}::${node}`,
  ruleId,
  instancePath: [body],
  sourceId: node,
  definitionId: `lib:definition:type-${ruleId.toLowerCase()}`,
  props: {},
  children: [],
});

function runtime() {
  const records = ["project:node:a", "project:node:b"].flatMap((body) => [
    record(body, "project:node:nav", "SideNav"),
    record(body, "project:node:panel", "SideNavPanel"),
    record(body, "project:node:disclosure", "Disclosure"),
  ]);
  const domInputs = new Map(records.map((entry) => [entry.id, entry]));
  const graph = {
    getEntry: (id: string) =>
      id === LAYOUT
        ? { kind: "definition", id, usage: "layout" }
        : id?.startsWith("project:node:")
          ? { kind: "node", id, definitionId: LAYOUT }
          : undefined,
    entriesOfKind: () => [],
  };
  const root = { domInputs, runtime: { graph } };
  return new CatalogPreviewInteractions({
    graph: () => graph,
    root: () => root,
    subscribe: () => () => {},
    navigate: () => {},
    showToast: () => {},
  } as never);
}

describe("레이아웃 컴포넌트의 runtime 상태", () => {
  const A = "project:node:a::project:node:";
  const B = "project:node:b::project:node:";

  it("펼친 트리 · 접은 패널 · 펼친 Disclosure 가 같은 레이아웃의 다른 페이지에서도 그대로다", () => {
    const preview = runtime();
    preview.setRuntimeProps(`${A}nav`, { expandedKeys: ["about"] });
    preview.setRuntimeProps(`${A}panel`, { isCollapsed: true });
    preview.setRuntimeProps(`${A}disclosure`, { isExpanded: true });
    expect(preview.overrideOf(`${B}nav`)?.expandedKeys).toEqual(["about"]);
    expect(preview.overrideOf(`${B}panel`)?.isCollapsed).toBe(true);
    expect(preview.overrideOf(`${B}disclosure`)?.isExpanded).toBe(true);
  });

  it("열린 overlay · 폼 오류 · 표 정렬 · 검색은 그 페이지에만 남는다", () => {
    const preview = runtime();
    const page = {
      isOpen: true,
      validationErrors: { name: "x" },
      sortDescriptor: { column: "name", direction: "ascending" },
      searchText: "a",
    };
    preview.setRuntimeProps(`${A}disclosure`, { ...page, isExpanded: true });
    expect(preview.overrideOf(`${B}disclosure`)).toEqual({ isExpanded: true });
    expect(preview.overrideOf(`${A}disclosure`)).toEqual({
      ...page,
      isExpanded: true,
    });
    // (읽을 때마다 같은 객체 — 합친 값이 렌더를 되풀이시키지 않는다.)
    expect(preview.overrideOf(`${A}disclosure`)).toBe(
      preview.overrideOf(`${A}disclosure`),
    );
  });
});

describe("「Remember sizes」 복원", () => {
  it("이어받은 크기가 있으면 그 페이지의 옛 저장값으로 덮지 않는다", () => {
    const writes: unknown[] = [];
    const held: Record<string, unknown> = { size: 40 };
    const storage = {
      getItem: () => JSON.stringify({ panel: { size: 20, isCollapsed: true } }),
      setItem: () => {},
      removeItem: () => {},
    };
    CatalogPreviewSession.prototype["restoreResizablePanels"].call({
      runtimePropsWriter: (_id: string, patch: unknown) => writes.push(patch),
      readScheduleRuntime: () => held,
      graph: { projectId: "project:project:p" },
      currentRoot: { domInputs: new Map([["panel", {}]]) },
      options: { tableStateStorage: storage },
      restoredPanels: new Set<string>(),
      remembersPanel: () => true,
    } as never);
    expect(writes).toEqual([{ isCollapsed: true }]);
  });
});

describe("「Remember sizes」 — 레이아웃의 Panel", () => {
  const A = "project:node:a::project:node:panel";
  const B = "project:node:b::project:node:panel";
  const graph = {
    projectId: "project:project:p",
    getEntry: (id: string) =>
      id === LAYOUT
        ? { kind: "definition", id, usage: "layout" }
        : { kind: "node", id, definitionId: LAYOUT },
  };
  const domInputs = new Map(
    ["project:node:a", "project:node:b"].map((body) => {
      const entry = record(body, "project:node:panel", "ResizablePanel");
      return [entry.id, entry] as const;
    }),
  );

  it("마지막에 정한 크기가 새로고침 뒤 어느 페이지에서 열어도 돌아온다", () => {
    const store = new Map<string, string>();
    const writes: [string, unknown][] = [];
    const session = () => ({
      graph,
      currentRoot: { domInputs },
      options: {
        tableStateStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => store.set(key, value),
          removeItem: (key: string) => store.delete(key),
        },
      },
      restoredPanels: new Set<string>(),
      remembersPanel: () => true,
      runtimePropsWriter: (id: string, patch: unknown) =>
        writes.push([id, patch]),
    });
    const remember = CatalogPreviewSession.prototype.rememberRuntimeProps;
    const first = session();
    remember.call(first as never, A, { size: 55 });
    remember.call(first as never, B, { size: 65 });

    CatalogPreviewSession.prototype["restoreResizablePanels"].call(
      session() as never,
    );
    expect(writes).toEqual([
      [A, { size: 65 }],
      [B, { size: 65 }],
    ]);
  });
});

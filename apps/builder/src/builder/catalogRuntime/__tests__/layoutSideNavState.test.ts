/**
 * 레이아웃의 SideNav 는 페이지마다 다른 record 다 — 펼침 · 접힘 runtime 값은 레이아웃 위치로 이어진다
 * (사용자 보고 2026-12-10: 2차 메뉴를 누르면 이동하면서 트리가 닫혔다).
 */
import { describe, expect, it } from "vitest";
import { CatalogPreviewInteractions } from "../../../../../../packages/shared/src/catalog/runtime/catalogPreviewInteractions";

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

describe("레이아웃 SideNav 의 runtime 상태", () => {
  it("펼친 트리 · 접은 패널이 같은 레이아웃의 다른 페이지에서도 그대로다", () => {
    const preview = runtime();
    preview.setRuntimeProps("project:node:a::project:node:nav", {
      expandedKeys: ["about"],
    });
    preview.setRuntimeProps("project:node:a::project:node:panel", {
      isCollapsed: true,
    });
    expect(
      preview.overrideOf("project:node:b::project:node:nav")?.expandedKeys,
    ).toEqual(["about"]);
    expect(
      preview.overrideOf("project:node:b::project:node:panel")?.isCollapsed,
    ).toBe(true);
  });

  it("SideNav 가족이 아닌 것은 페이지별 그대로다", () => {
    const preview = runtime();
    preview.setRuntimeProps("project:node:a::project:node:disclosure", {
      isExpanded: true,
    });
    expect(
      preview.overrideOf("project:node:b::project:node:disclosure"),
    ).toBeUndefined();
  });
});

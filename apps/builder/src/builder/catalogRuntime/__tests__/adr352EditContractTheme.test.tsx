/**
 * ADR-352 Phase 1 (판독 M1, 2026-12-25) — 차트를 고른 채 테마의 Radius 단계를 바꾸면 패널 「Bar Radius」 칸의
 * 기준값이 따라와야 한다.
 *
 * 기준값은 rule 의 radius 토큰을 지금 테마로 푼 px 다 (`withRuleDefaults`). 테마 명령은 Chart 노드를 건드리지 않아
 * step 구독만으로는 계약 cache 가 비워지지 않았다 — 막대는 8px 로 그려지는데 칸은 4 에 머물렀다.
 */
import "fake-indexeddb/auto";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { createChartInitialProps } from "@composition/rendering";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  updateTheme,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogCreationProps,
  catalogPaletteDefinitionId,
} from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { WorkspaceContext, useCatalogEditContract } from "../react.runtime";
import { CatalogStorage } from "../storage";
import { catalogThemeState } from "../theme";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const THEME = "project:theme:adr352-edit-contract" as EntryId<"theme">;
const BODY = "project:node:home-body" as NodeId;
const CHART = "project:node:adr352-bar" as NodeId;

let unmount: (() => void) | undefined;
afterEach(() => {
  unmount?.();
  unmount = undefined;
});

async function open() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr352-edit-contract" as EntryId<"project">,
        name: "ADR-352 edit contract",
        themeId: THEME,
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr352-edit-contract-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      theme: catalogThemeState,
    },
  );
  const definitionId = catalogPaletteDefinitionId(library, "Chart");
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: CHART,
          definitionId,
          children: [],
          props: catalogCreationProps(
            workspace.runtime.graph,
            definitionId,
            "Chart",
            createChartInitialProps("bar", "chart-bar") as unknown as Record<
              string,
              unknown
            >,
          ),
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [CHART],
      newId: workspace.newId,
    }),
  );
  return workspace;
}

describe("ADR-352 편집 계약 — 테마를 따르는 기준값", () => {
  it("선택을 유지한 채 테마 Radius 를 바꾸면 Bar Radius 기준값이 따라온다 (되돌리기도)", async () => {
    const workspace = await open();
    const target = { kind: "node" as const, id: CHART };
    function Probe() {
      const contract = useCatalogEditContract(target);
      return createElement(
        "output",
        null,
        String(contract.fields.find((f) => f.key === "barRadius")?.baseValue),
      );
    }
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.body.appendChild(document.createElement("div"));
    const reactRoot = createRoot(host);
    unmount = () => {
      act(() => reactRoot.unmount());
      host.remove();
    };
    await act(async () =>
      reactRoot.render(
        createElement(
          WorkspaceContext.Provider,
          { value: workspace },
          createElement(Probe),
        ),
      ),
    );
    const shown = () => Number(host.textContent);
    const initial = shown();
    expect(initial).toBeGreaterThan(0);

    const setRadius = (radius: "none" | "xl") =>
      act(async () => {
        workspace.execute(updateTheme({ id: THEME, preset: { radius } }));
      });
    await setRadius("xl");
    expect(shown()).toBe(initial * 2);
    await setRadius("none");
    expect(shown()).toBe(0);
    await act(async () => {
      workspace.undo();
    });
    expect(shown()).toBe(initial * 2);
    await act(async () => {
      workspace.undo();
    });
    expect(shown()).toBe(initial);
  });
});

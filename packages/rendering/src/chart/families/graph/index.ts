/**
 * ADR-352 Phase 6 — graph family: 관계 2 (Tree · Network). chunk 하나 (`registry.ts` 의 `import("./graph")`) — 이 종류를 쓰는
 * 문서만 받는다.
 */
import { resolveChartRoleDefaults } from "../../roles";
import type { ChartProps, ChartScene } from "../../types";
import { categoryContext, type CategoryContext } from "../category/common";
import { SAMPLES } from "../graphSamples";
import type { ChartFamily, ChartVisitInput } from "../types";
import { networkNodeAt, networkNodes, nodeLinkScene } from "./nodeLink";
import { nodeTreeScene, treeBranches } from "./nodeTree";

const SCENES: Partial<
  Record<ChartProps["chartType"], (ctx: CategoryContext) => ChartScene>
> = {
  nodeTree: nodeTreeScene,
  nodeLink: nodeLinkScene,
};

/** 장면과 같은 입력 — 값이 없는 역할은 기본 열 이름으로. */
const contextOf = ([props, rows, size, metrics]: ChartVisitInput) =>
  categoryContext(
    resolveChartRoleDefaults(props, rows),
    rows,
    size,
    metrics,
    false,
  );

export const graphFamily: ChartFamily = {
  id: "graph",
  buildScene: (props, rows, size, metrics) =>
    SCENES[props.chartType]!(
      categoryContext(props, rows, size, metrics, false),
    ),
  visit: {
    nodes: (...input) => networkNodes(contextOf(input)),
    nodeAt: (x, y, ...input) => networkNodeAt(x, y, contextOf(input)),
    branches: (...input) => treeBranches(contextOf(input)),
  },
  ...SAMPLES,
};

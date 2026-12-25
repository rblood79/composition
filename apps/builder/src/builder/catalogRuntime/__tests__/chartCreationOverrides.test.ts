import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  CHART_DESCRIPTORS,
  createChartInitialProps,
  radius,
} from "@composition/rendering";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  createComponent,
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogBoundRows } from "../dataBinding";
import { catalogCollectionTables } from "../catalogDataStore";
import { readPropSource } from "../../../../../../packages/shared/src/catalog/resolution/fieldSource";
import {
  catalogCreationProps,
  catalogPaletteDefinitionId,
} from "../paletteInsert";
import {
  catalogEditContract,
  catalogPropertiesPatchCommand,
} from "../editContract";
import { chartTypeChangePatch } from "../../panels/properties/ChartAuthoringControls";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A palette Chart starts with only what differs from its origin (2026-11-16 /fix — every kind
 * listed ~30 Overrides the moment it was placed). The Chart origin is a composite whose values
 * live on its template root (`defaults: {}`), so comparing a creation prop with the definition's
 * defaults kept every one of them as the instance's own write.
 */
const BODY = "project:node:home-body" as NodeId;
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

async function placeAll() {
  const library = await buildCodeCatalogLibrary();
  const workspace: CatalogWorkspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:chart-creation" as EntryId<"project">,
        name: "Chart creation",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `chart-creation-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
      root: {
        rows: (binding, kind) =>
          catalogBoundRows(
            binding,
            catalogCollectionTables(workspace.runtime.graph),
            kind,
          ),
      },
    },
  );
  const definitionId = catalogPaletteDefinitionId(library, "Chart");
  const placed = CHART_DESCRIPTORS.map((descriptor, index) => {
    const id = `project:node:chart-${index}` as NodeId;
    const initial = createChartInitialProps(
      descriptor.chartType,
      descriptor.paletteId,
    ) as unknown as Record<string, unknown>;
    return {
      id,
      paletteId: descriptor.paletteId,
      initial,
      entry: {
        kind: "node" as const,
        id,
        definitionId,
        children: [],
        props: catalogCreationProps(
          workspace.runtime.graph,
          definitionId,
          "Chart",
          initial,
        ),
        visual: {},
        sizing: {},
        descendantOverrides: [],
      },
    };
  });
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: placed.map((item) => item.entry),
      rootIds: placed.map((item) => item.id),
      newId: workspace.newId,
    }),
  );
  return { graph: workspace.runtime.graph, placed, workspace };
}

describe("palette Chart creation props", () => {
  // (The origin is the direct Chart — `CHART_DEFAULT_PROPS`, grid off; the palette's cartesian kinds
  // turn the grid on.)
  it("a Bar Chart writes only its grid and its hover display — the rest is its origin", async () => {
    const { graph, placed } = await placeAll();
    const bar = placed.find((item) => item.paletteId === "chart-bar")!;
    const node = graph.getEntry(bar.id);
    // (`hoverStyle` · `tooltipPlacement` — 새 차트는 가리킴 강조 · 위쪽 고정 툴팁으로 시작한다, ADR-352 Phase 1-C.
    //   `gridFade` — 새 직교 차트는 격자 끝 흐림으로 시작한다. `tickDensity` — 값 눈금 상한.)
    expect(node?.kind === "node" && Object.keys(node.props).sort()).toEqual([
      "gridFade",
      "gridLine",
      "hoverStyle",
      "tickDensity",
      "tooltipPlacement",
    ]);
  });

  it("a Line Chart writes only what differs from the bar origin", async () => {
    const { graph, placed } = await placeAll();
    const line = placed.find((item) => item.paletteId === "chart-line")!;
    const node = graph.getEntry(line.id);
    const keys = node?.kind === "node" ? Object.keys(node.props).sort() : [];
    // (`edgeFade` — 새 line · area 는 양끝 흐림으로 시작한다, ADR-352 Phase 1-C.)
    expect(keys).toEqual([
      "chartType",
      "curve",
      "edgeFade",
      "gridFade",
      "gridLine",
      "hoverStyle",
      "tickDensity",
      "tooltipPlacement",
    ]);
  });

  it("every kind shows its palette values, and each own write differs from what shows without it", async () => {
    const { graph, placed } = await placeAll();
    for (const { id, paletteId, initial } of placed) {
      const target = { kind: "node" as const, id };
      for (const [key, value] of Object.entries(initial)) {
        if (value === undefined) continue;
        const reading = readPropSource(graph, target, key);
        expect(same(reading.value, value), `${paletteId}.${key}`).toBe(true);
        if (reading.own)
          expect(
            same(reading.inherited.value, value),
            `${paletteId}.${key} kept though inherited`,
          ).toBe(false);
      }
    }
  });

  // ADR-352 Phase 1 (사용자 결정 2026-12-25) — 막대 모서리의 기준값은 binding 의 고정 값이 아니라 활성 rule 의 radius
  //   토큰 (테마의 모서리 단계) 이다: 패널 칸이 그리는 값과 같은 수를 보인다.
  it("the Bar Radius field's base value is the rule's radius token — it follows the installed theme map", async () => {
    const { graph, placed, workspace } = await placeAll();
    const bar = placed.find((item) => item.paletteId === "chart-bar")!;
    const field = () =>
      catalogEditContract(graph, workspace.readModel, {
        kind: "node",
        id: bar.id,
      }).fields.find((f) => f.key === "barRadius")!;
    const original = radius.sm;
    try {
      expect(original).toBeGreaterThan(0);
      expect(field()).toMatchObject({
        baseValue: original,
        currentValue: original,
        isOverridden: false,
      });
      radius.sm = 2;
      expect(field().baseValue).toBe(2);
      radius.sm = 0;
      expect(field().baseValue).toBe(0);
    } finally {
      radius.sm = original;
    }
    // (그 값은 문서에 쓰이지 않는다 — 노드에 `barRadius` 가 없다.)
    const node = graph.getEntry(bar.id);
    expect(node?.kind === "node" && "barRadius" in node.props).toBe(false);
  });
});

// ADR-352 (판독 2026-12-25) — 새 Scatter 는 시간 스케일로 시작한다. 컴포넌트로 만든 뒤 사본의 종류를 바꾸면 그 값을
//   지우는 것으로는 꺼지지 않는다 (원본의 `time` 을 물려받는다).
describe("Scatter 컴포넌트의 instance — 종류 변경", () => {
  it("instance 를 Bar 로 바꾸면 시간 스케일이 꺼진다", async () => {
    const { workspace, graph, placed } = await placeAll();
    const scatter = placed.find((item) => item.paletteId === "chart-scatter")!;
    const instance = workspace.execute(
      createComponent({
        id: scatter.id,
        name: "Dots",
        newId: workspace.newId,
      }),
    ).plan.selectAfter![0]! as NodeId;
    const target = { kind: "node" as const, id: instance };
    const read = (key: string) => readPropSource(graph, target, key).value;
    expect(read("dimensionScale")).toBe("time");
    const patch = chartTypeChangePatch(
      { chartType: "scatter", dimensionScale: "time" },
      "bar",
    );
    workspace.execute(
      catalogPropertiesPatchCommand(graph, [target], patch, read, new Set())!,
    );
    expect(read("chartType")).toBe("bar");
    expect(read("dimensionScale")).toBe("category");
  });
});

// ADR-352 — 사본 (컴포넌트의 instance) 은 종류 · 표본 · 역할을 원본에서 물려받는다. 연결 · 해제의 역할 맞춤이 사본
//   자신의 값만 읽으면 Scatter 사본을 Bar 로 보고, 물려받은 시간 스케일이 남아 숫자 표에서 비었다.
describe("Chart 컴포넌트의 instance — 데이터 연결 · 해제", () => {
  const PARTS = "data:collection:parts";
  const parts = {
    kind: "collection" as const,
    id: PARTS as never,
    name: "Parts",
    schema: [
      { id: "f-name", key: "name", type: "string" as const },
      { id: "f-hours", key: "hours", type: "number" as const },
      { id: "f-wear", key: "wear", type: "number" as const },
    ],
    mockData: [{ name: "a", hours: 1, wear: 2 }],
    useMockData: true,
  };
  async function instanceOf(
    paletteId: string,
    originProps: Record<string, unknown> = {},
  ) {
    const { workspace, graph, placed } = await placeAll();
    const origin = placed.find((item) => item.paletteId === paletteId)!;
    if (Object.keys(originProps).length)
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: origin.id }],
          props: Object.fromEntries(
            Object.entries(originProps).map(([key, value]) => [
              key,
              { kind: "set" as const, value: value as never },
            ]),
          ),
        }),
      );
    const instance = workspace.execute(
      createComponent({
        id: origin.id,
        name: "Copy",
        newId: workspace.newId,
      }),
    ).plan.selectAfter![0]! as NodeId;
    workspace.execute(addCollection({ entry: parts }));
    const target = { kind: "node" as const, id: instance };
    const read = (key: string) => readPropSource(graph, target, key).value;
    const bind = (collectionId: string | undefined) =>
      workspace.execute(
        catalogBindingCommand(
          [target],
          collectionId ? ({ collectionId, fieldMap: {} } as never) : undefined,
          workspace.newId,
        ),
      );
    /** 화면이 읽는 행 수. */
    const rowCount = () =>
      [...workspace.root.domInputs.values()]
        .filter((record) => record.sourceId === instance)
        .map((record) => (record.props.data as unknown[] | undefined)?.length);
    return { read, bind, rowCount };
  }

  // 사본은 「컴포넌트 안의 컴포넌트」 다 — 연결한 행이 안쪽 차트까지 가지 않아 예시 행을 그렸다.
  it.each(["chart-bar", "chart-line", "chart-area", "chart-radar"])(
    "%s 사본은 연결한 표의 행을 그리고, 해제하면 예시 행으로 돌아간다",
    async (paletteId) => {
      const { bind, rowCount } = await instanceOf(paletteId);
      const sample = rowCount();
      bind(PARTS);
      expect(rowCount()).toEqual([parts.mockData.length]);
      bind(undefined);
      expect(rowCount()).toEqual(sample);
    },
  );

  it("Scatter 사본에 숫자 표를 연결하면 숫자 산점도, 해제하면 날짜 표본", async () => {
    const { read, bind } = await instanceOf("chart-scatter");
    const before = [read("dimension"), read("metric")];
    bind(PARTS);
    expect(read("dimensionScale")).toBe("category");
    expect(read("dimension")).toBe("#f-hours");
    expect(read("metric")).toBe("#f-wear");
    bind(undefined);
    expect(read("dimensionScale")).toBe("time");
    expect([read("dimension"), read("metric")]).toEqual(before);
  });

  // 놓은 차트 (사본이 아닌) 도 같은 명령을 지난다. 예시 행에 숫자 열이 둘 (`value` · `size`) 이어도 해제하면 날짜가 X.
  it("놓은 Scatter — 연결하면 숫자, 해제하면 날짜 예시 (`size` 열이 있어도)", async () => {
    const { workspace, graph, placed } = await placeAll();
    const { id } = placed.find((item) => item.paletteId === "chart-scatter")!;
    const target = { kind: "node" as const, id };
    workspace.execute(
      setFields({
        targets: [target],
        props: {
          data: {
            kind: "set",
            value: [{ category: "2026-05-04", value: 12, size: 3 }] as never,
          },
        },
      }),
    );
    workspace.execute(addCollection({ entry: parts }));
    const read = (key: string) => readPropSource(graph, target, key).value;
    const bind = (collectionId: string | undefined) =>
      workspace.execute(
        catalogBindingCommand(
          [target],
          collectionId ? ({ collectionId, fieldMap: {} } as never) : undefined,
          workspace.newId,
        ),
      );
    bind(PARTS);
    expect(read("dimensionScale")).toBe("category");
    expect(read("dimension")).toBe("#f-hours");
    bind(undefined);
    expect(read("dimensionScale")).toBe("time");
    expect(read("dimension")).not.toBe("#f-hours");
  });

  it("원본이 적어 둔 역할은 연결 때 덮고, 해제하면 다시 물려받는다", async () => {
    const { read, bind } = await instanceOf("chart-bar", {
      color: "squadron",
      goalField: "value",
    });
    bind(PARTS);
    // (새 표에 없는 선택 역할 — 자기 값을 남기지 않는다: 원본 값은 없는 열이라 그리는 쪽이 해제로 읽는다.)
    expect(read("color")).toBe("squadron");
    bind(undefined);
    expect(read("color")).toBe("squadron");
    expect(read("goalField")).toBe("value");
  });
});

// 해제는 지금 표본에서 읽히는 지정을 그대로 둔다 — 물려받은 값은 지금 값이 표본에 없을 때만 되살린다.
describe("Chart 데이터 해제 — 자기 지정과 물려받은 레이어", () => {
  const PARTS = "data:collection:targets";
  const collection = (schema: { id: string; key: string; type: string }[]) => ({
    kind: "collection" as const,
    id: PARTS as never,
    name: "Targets",
    schema: schema as never,
    mockData: [{ name: "a", hours: 1, target: 2 }],
    useMockData: true,
  });
  const columns = [
    { id: "f-name", key: "name", type: "string" },
    { id: "f-hours", key: "hours", type: "number" },
    { id: "f-target", key: "target", type: "number" },
  ];
  const write = (values: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(values).map(([key, value]) => [
        key,
        { kind: "set" as const, value: value as never },
      ]),
    );
  async function chart(originProps: Record<string, unknown>, copy: boolean) {
    const { workspace, graph, placed } = await placeAll();
    let id = placed.find((item) => item.paletteId === "chart-bar")!.id;
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: write(originProps),
      }),
    );
    if (copy)
      id = workspace.execute(
        createComponent({ id, name: "Copy", newId: workspace.newId }),
      ).plan.selectAfter![0]! as NodeId;
    workspace.execute(addCollection({ entry: collection(columns) }));
    const target = { kind: "node" as const, id };
    const read = (key: string) => readPropSource(graph, target, key).value;
    const bind = (collectionId: string | undefined) =>
      workspace.execute(
        catalogBindingCommand(
          [target],
          collectionId ? ({ collectionId, fieldMap: {} } as never) : undefined,
          workspace.newId,
        ),
      );
    return { read, bind };
  }
  const rows = [{ category: "Mon", value: 1, target: 9 }];

  it("표에도 예시에도 있는 열을 고른 지정은 해제해도 남는다", async () => {
    const { read, bind } = await chart({ data: rows, metric: "target" }, false);
    bind(PARTS);
    expect(read("metric")).toBe("target");
    bind(undefined);
    expect(read("metric")).toBe("target");
  });

  it("값 열 목록 (columns) 도 해제해도 남는다", async () => {
    const { read, bind } = await chart(
      { data: rows, dataMode: "columns", valueFields: ["target"] },
      false,
    );
    bind(PARTS);
    bind(undefined);
    expect(read("valueFields")).toEqual(["target"]);
  });

  it("사본의 레이어는 해제하면 원본의 값 열로 돌아온다", async () => {
    const layers = [{ id: "goal", type: "line", value: "value" }];
    const { read, bind } = await chart({ data: rows, layers }, true);
    bind(PARTS);
    expect(read("layers")).not.toEqual(layers);
    bind(undefined);
    expect(read("layers")).toEqual(layers);
  });
});

// 화면은 원본의 연결 · 값을 읽는다 — 사본의 해제와 표 교체가 그것을 따른다.
describe("Chart 사본 — 원본이 표에 연결돼 있거나 값을 적어 둔 경우", () => {
  const table = (id: string, keys: [string | undefined, string, string][]) => ({
    kind: "collection" as const,
    id: id as never,
    name: id,
    schema: keys.map(([fieldId, key, type]) => ({
      ...(fieldId ? { id: fieldId } : {}),
      key,
      type,
    })) as never,
    mockData: [Object.fromEntries(keys.map(([, key], i) => [key, i + 1]))],
    useMockData: true,
  });
  const A = table("data:collection:a", [
    ["a-n", "name", "string"],
    ["a-h", "hours", "number"],
    ["a-w", "wear", "number"],
    ["a-s", "squadron", "string"],
  ]);
  const B = table("data:collection:b", [
    ["b-n", "name", "string"],
    ["b-v", "cycles", "number"],
    ["b-c", "cost", "number"],
  ]);
  const PLAIN = table("data:collection:plain", [
    [undefined, "category", "string"],
    [undefined, "value", "number"],
  ]);
  async function copyOf(
    paletteId: string,
    prepare: (
      bind: (id: NodeId, collectionId: string | undefined) => void,
      workspace: CatalogWorkspace,
      id: NodeId,
    ) => void,
  ) {
    const { workspace, graph, placed } = await placeAll();
    const origin = placed.find((item) => item.paletteId === paletteId)!.id;
    for (const entry of [A, B, PLAIN])
      workspace.execute(addCollection({ entry }));
    const bind = (id: NodeId, collectionId: string | undefined) => {
      workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id }],
          collectionId ? ({ collectionId, fieldMap: {} } as never) : undefined,
          workspace.newId,
        ),
      );
    };
    prepare(bind, workspace, origin);
    const copy = workspace.execute(
      createComponent({ id: origin, name: "Copy", newId: workspace.newId }),
    ).plan.selectAfter![0]! as NodeId;
    const read = (key: string) =>
      readPropSource(graph, { kind: "node", id: copy }, key).value;
    return { read, bind: (c: string | undefined) => bind(copy, c) };
  }
  const writes =
    (key: string, value: string) =>
    (_: unknown, workspace: CatalogWorkspace, id: NodeId) => {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: { [key]: { kind: "set", value: value as never } },
        }),
      );
    };

  it("원본이 연결된 Scatter — 사본의 해제는 원본 표의 역할 · 스케일로 돌아간다", async () => {
    const { read, bind } = await copyOf("chart-scatter", (bindTo, _, id) =>
      bindTo(id, A.id),
    );
    const keys = ["dimension", "metric", "dimensionScale"];
    const before = keys.map(read);
    bind(B.id);
    expect(read("metric")).not.toBe(before[1]);
    bind(undefined);
    expect(keys.map(read)).toEqual(before);
  });

  it("원본의 계열 칸 — 그 열이 없는 표를 거쳐 있는 표로 가면 다시 그 열이다", async () => {
    const { read, bind } = await copyOf(
      "chart-bar",
      writes("color", "squadron"),
    );
    bind(B.id);
    bind(A.id);
    expect(read("color")).toBe("squadron");
  });

  it("원본이 다른 열을 적어 둔 필수 칸 — 기본 이름 열로 잡히면 그 이름을 적는다", async () => {
    const { read, bind } = await copyOf(
      "chart-bar",
      writes("metric", "target"),
    );
    bind(PLAIN.id);
    expect(read("metric")).toBe("value");
  });

  it("원본이 적어 둔 예시의 열 — 해제하면 기본 이름이 아니라 그 열이다", async () => {
    const { read, bind } = await copyOf("chart-bar", (_, workspace, id) =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: {
            data: {
              kind: "set",
              value: [{ category: "Mon", value: 1, target: 9 }] as never,
            },
            metric: { kind: "set", value: "target" as never },
          },
        }),
      ),
    );
    bind(B.id);
    expect(read("metric")).toBe("#b-v");
    bind(undefined);
    expect(read("metric")).toBe("target");
  });
});

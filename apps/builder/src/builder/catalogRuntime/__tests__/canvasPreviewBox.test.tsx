// @vitest-environment jsdom
/**
 * 2026-12-30 전체 점검 — Canvas 의 배치 (자체 엔진) 가 Preview 의 CSS 와 갈린 자리들. Canvas 는 엔진 상자,
 * Preview 는 정적 마크업의 인라인 스타일 · rule 값을 읽는다.
 */
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type {
  CatalogConsumerNode,
  CatalogTextMeasure,
} from "../compositionRoot";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { bindCatalogCanvas } from "../canvasBinding";
import { renderCatalogDom } from "../domBinding";
import { catalogBoxModel } from "../boxModel";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const OWNER = "project:node:owner" as NodeId;

/** A fixed-advance text measure (no fonts here): words wrap at the width. */
const measure: CatalogTextMeasure = (value, font, width) => {
  const advance = font.fontSize * 0.5;
  const words = value.split(" ").map((word) => word.length * advance);
  const single = value.length * advance;
  const line = font.fontSize * (font.lineHeight || 1.2);
  let lines = 1;
  if (width !== undefined) {
    let used = 0;
    for (const word of words) {
      if (used > 0 && used + advance + word > width) {
        lines += 1;
        used = word;
      } else used += (used > 0 ? advance : 0) + word;
    }
  }
  return {
    width: single,
    exactWidth: single,
    minWidth: Math.max(...words),
    height: lines * line,
  };
};
type Writes = Record<string, unknown>;
const set = (values: Writes) =>
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, { kind: "set", value }]),
  );

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
});

async function open(
  type: string,
  write: {
    props?: Writes;
    visual?: Writes;
    sizing?: Writes;
    layout?: Writes;
  } = {},
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:canvas-preview-box" as const,
        name: "Canvas preview box",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `canvas-preview-box-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: measure,
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: OWNER,
          definitionId: catalogPaletteDefinitionId(library, type),
          children: [],
          props: set(write.props ?? {}),
          visual: set(write.visual ?? {}),
          sizing: set(write.sizing ?? {}),
          ...(write.layout ? { layout: set(write.layout) } : {}),
          descendantOverrides: [],
        } as unknown as NodeEntry,
      ],
      rootIds: [OWNER],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const records = () => [...root.canvasInputs.values()];
  const owner = () => records().find((record) => record.sourceId === OWNER)!;
  const all = (wanted: string): CatalogConsumerNode[] =>
    records().filter((record) => root.typeOf(record) === wanted);
  const box = (id: string) =>
    root.getGeometry([id]).get(id) as {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  return {
    workspace,
    root,
    owner,
    all,
    box,
    boxOf: (wanted: string) => box(all(wanted)[0]!.id),
    canvas: (id = owner().id) => {
      const bound = bindCatalogCanvas(root, [...root.canvasInputs.keys()]);
      const data = getSkiaNode(id)! as SkiaNodeData;
      bound.dispose();
      return data;
    },
    dom: () => {
      const host = document.createElement("div");
      host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, owner().id));
      return host.querySelector<HTMLElement>(
        `[data-catalog-id="${owner().id}"]`,
      )!;
    },
    edit: (fields: Partial<Record<"props" | "visual" | "layout", Writes>>) =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: OWNER }],
          ...Object.fromEntries(
            Object.entries(fields).map(([key, values]) => [key, set(values!)]),
          ),
        } as never),
      ),
  };
}

describe("rule 의 자기 정렬 · 간격", () => {
  it("FieldLabel 의 `align-self: flex-start` 가 Canvas 배치에 닿는다", async () => {
    const field = await open("TextField", { layout: { alignItems: "center" } });
    const label = field.all("FieldLabel")[0]!;
    expect(label.layout.alignSelf).toBe("flex-start");
    expect(field.box(label.id).x).toBe(field.box(field.owner().id).x);
  });

  it("작성한 gap 은 rule 의 row-gap · column-gap 을 이기고, 적지 않은 rule 간격은 남는다", async () => {
    const plain = await open("Meter");
    const { rowGap, columnGap } = plain.owner().layout;
    expect(columnGap).toBeDefined();
    expect(columnGap).not.toBe(rowGap);

    const written = await open("Meter", { visual: { gap: 24 } });
    expect(written.owner().layout.rowGap).toBeUndefined();
    expect(written.owner().layout.columnGap).toBeUndefined();
    const label = written.boxOf("FieldLabel");
    const track = written.boxOf("MeterTrack");
    expect(track.y - (label.y + label.height)).toBeCloseTo(24, 1);

    const longhand = await open("Meter", {
      visual: { gap: 24 },
      layout: { columnGap: "3px" },
    });
    expect(longhand.owner().layout.columnGap).toBe("3px");
    expect(longhand.owner().layout.rowGap).toBeUndefined();
  });

  it("끌어서 바꾸는 동안의 gap 도 저장한 뒤와 같다", async () => {
    const meter = await open("Meter");
    meter.root.previewRecord(meter.owner().id, { visual: { gap: 24 } });
    const label = meter.boxOf("FieldLabel");
    const track = meter.boxOf("MeterTrack");
    expect(track.y - (label.y + label.height)).toBeCloseTo(24, 1);
    meter.root.previewRecord(meter.owner().id);
    expect(meter.owner().layout.columnGap).toBeDefined();
  });

  it("옆 라벨 LabeledValue 의 Preview 는 rule 의 column-gap 을 지우지 않고, 작성한 gap 은 이긴다", async () => {
    const side = await open("LabeledValue", {
      props: { labelPosition: "side" },
    });
    const { columnGap } = side.owner().layout;
    expect(Number.parseFloat(columnGap!)).toBeGreaterThan(0);
    expect(side.dom().style.columnGap).toBe(columnGap);

    const written = await open("LabeledValue", {
      props: { labelPosition: "side" },
      visual: { gap: 24 },
    });
    expect(written.dom().style.columnGap).toBe("24px");
  });
});

describe("작성한 값과 규칙의 최소 크기", () => {
  it("작성한 flexDirection 은 ResizablePanelGroup 의 파생 방향을 이긴다", async () => {
    const group = await open("ResizablePanelGroup", {
      sizing: { width: 400, height: 300 },
      layout: { flexDirection: "column" },
    });
    const [first, second] = group.all("ResizablePanel").map((p) => p.id);
    expect(group.box(second!).x).toBe(group.box(first!).x);
  });

  it("「Show all」 의 높이는 Tag 크기의 조작 높이다", async () => {
    for (const size of ["S", "L"]) {
      const tags = await open("TagGroup", {
        props: { size, maxRows: 1 },
        sizing: { width: 90 },
      });
      const tag = tags.all("Tag")[0]!;
      const list = tags.all("TagList")[0]!;
      const action = tags.root.tagShowAllInputs.get(list.id);
      expect(action?.style.height).toBe(`${Number(tag.visual.minHeight)}px`);
    }
  });

  it("Tree 줄은 한 줄이면 최소 높이, 두 줄이면 글자와 rule 여백만큼이다", async () => {
    const tree = await open("Tree", { sizing: { width: 600 } });
    const rowOf = () => tree.all("TreeItemContent")[0]!;
    const item = tree.all("TreeItem")[0]!;
    const min = Number(item.visual.minHeight);
    expect(tree.box(rowOf().id).height).toBe(min);
    // (2026-10-25: the content record itself has no minimum.)
    expect(rowOf().visual.minHeight).toBeUndefined();

    const text = rowOf().children.find(
      (id) => tree.root.typeOf(tree.root.canvasInputs.get(id)!) === "Text",
    )!;
    const narrow = await open("Tree", { sizing: { width: 70 } });
    const row = narrow.all("TreeItemContent")[0]!;
    const line = tree.box(text).height;
    const words = row.children
      .map((id) => narrow.root.canvasInputs.get(id)!)
      .find((record) => narrow.root.typeOf(record) === "Text")!;
    const high = narrow.box(words.id).height;
    expect(high).toBeGreaterThan(line);
    expect(narrow.box(row.id).height).toBeCloseTo(
      Math.max(min, high + 2 * Number(row.visual.paddingY)),
      1,
    );
  });

  it("SideNavItem 은 목록 폭을 채운다", async () => {
    const nav = await open("SideNav", {
      sizing: { width: 300 },
      layout: { alignItems: "flex-start" },
    });
    const item = nav.all("SideNavItem")[0]!;
    expect(item.visual.width).toBe("100%");
    expect(nav.box(item.id).width).toBe(
      nav.box(nav.root.canvasInputs.get(item.parentId)!.id).width,
    );
  });

  it("필드 상자는 작성한 높이가 작아도 Input rule 의 최소 높이를 지킨다", async () => {
    for (const [size, height] of [
      ["S", 24],
      ["M", 32],
      ["L", 40],
    ] as const) {
      const field = await open("TextField", {
        props: { size },
        sizing: { height: 20 },
      });
      expect(field.boxOf("Group").height).toBe(height);
    }
  });
});

describe("차트 상자", () => {
  /** The chart's marks and words are in one box cut at the Chart's, whatever its size. */
  const sceneOf = (data: SkiaNodeData) =>
    (data.children ?? []).filter((child) => child.clipPath !== undefined);
  const lowest = (data: SkiaNodeData): number =>
    Math.max(
      0,
      ...(data.children ?? []).map((child) => child.y + lowest(child)),
    );

  it("그림은 Chart 상자에서 잘린다 — 상자의 바탕은 그대로", async () => {
    const chart = await open("Chart", { sizing: { width: 400, height: 20 } });
    const data = chart.canvas();
    const scene = sceneOf(data);
    expect(scene).toHaveLength(1);
    // (Its padding and border keep it taller than the written 20.)
    const { width, height } = chart.box(chart.owner().id);
    expect([scene[0]!.width, scene[0]!.height]).toEqual([width, height]);
    expect(data.children).toHaveLength(1);
  });

  it("아래 여백도 record 의 값이다 (rule 의 아래 여백 · 작성한 값)", async () => {
    const sizing = { width: 600, height: 400 };
    const bottomOf = async (visual?: Writes) => {
      const chart = await open("Chart", { sizing, visual });
      const { padding } = catalogBoxModel(chart.owner());
      return { padding: Number(padding!.bottom), at: lowest(chart.canvas()) };
    };
    const rule = await bottomOf();
    const written = await bottomOf({ paddingBottom: rule.padding + 60 });
    expect(written.padding).toBe(rule.padding + 60);
    expect(rule.at - written.at).toBeCloseTo(60, 0);
  });
});

describe("접힘 판", () => {
  it("DisclosurePanel 은 Canvas 에서도 넘친 내용을 자르고, 작성한 overflow 가 이긴다", async () => {
    const disclosure = await open("Disclosure", {
      props: { isExpanded: true },
    });
    const panel = disclosure.all("DisclosurePanel")[0]!;
    expect(panel.visual.overflow).toBe("clip");
    expect(disclosure.canvas(panel.id).clipChildren).toBe(true);
    disclosure.workspace.execute(
      setFields({
        targets: [disclosure.workspace.itemOfRecord(panel.id)!.target],
        visual: set({ overflow: "visible" }) as never,
      }),
    );
    const written = disclosure.all("DisclosurePanel")[0]!;
    expect(written.visual.overflow).toBe("visible");
    expect(disclosure.canvas(written.id).clipChildren).toBe(false);
  });
});

describe("TagGroup 옆 라벨", () => {
  it("라벨 · 목록이 한 줄, 설명은 목록 아래 같은 x — 넓은 폭에서도 목록이 폭을 가진다", async () => {
    for (const width of [900, 320]) {
      const group = await open("TagGroup", {
        props: { labelPosition: "side", description: "Pick some" },
        sizing: { width },
      });
      const label = group.boxOf("FieldLabel");
      const list = group.boxOf("TagList");
      const help = group.box(
        group
          .owner()
          .children.find((id) =>
            JSON.stringify(group.root.canvasInputs.get(id)!.props).includes(
              "Pick some",
            ),
          )!,
      );
      expect(list.x).toBeGreaterThanOrEqual(label.x + label.width);
      expect(list.x + list.width).toBeCloseTo(width, 0);
      expect(help.x).toBeCloseTo(list.x, 1);
      expect(help.y).toBeGreaterThanOrEqual(list.y + list.height);
      expect(label.y).toBe(list.y);
    }
  });
});

describe("폭이 남지 않은 글자", () => {
  it("폭 0 으로 배치된 글자는 낱말마다 줄을 바꾸고, 배치되지 않은 상자는 다시 재지 않는다", async () => {
    // (Padding as wide as the box leaves the words no width.)
    const text = await open("Text", {
      props: { children: "one two three" },
      visual: { paddingX: 20 },
      sizing: { width: 40 },
    });
    const id = text.owner().id;
    const line = (
      await open("Text", { props: { children: "one two three" } })
    ).boxOf("Text").height;
    expect(text.box(id).width).toBe(40);
    expect(text.box(id).height).toBeCloseTo(line * 3, 1);
  });
});

describe("side Form 안의 TagGroup", () => {
  it("라벨 규칙이 Form 의 라벨 열 폭을 읽는다", async () => {
    const group = await open("TagGroup", { props: { labelPosition: "side" } });
    expect(group.boxOf("FieldLabel").width).toBeLessThan(176);
    const FORM = "project:node:form" as NodeId;
    const TAGS = "project:node:tags" as NodeId;
    const entry = (id: NodeId, type: string, props: Writes) =>
      ({
        kind: "node",
        id,
        definitionId: catalogPaletteDefinitionId(library, type),
        children: [],
        props: set(props),
        visual: {},
        sizing: {},
        descendantOverrides: [],
      }) as unknown as NodeEntry;
    for (const [parent, id, type, props] of [
      [BODY, FORM, "Form", { labelPosition: "side" }],
      [FORM, TAGS, "TagGroup", {}],
    ] as const)
      group.workspace.execute(
        insertNodes({
          parent: { kind: "node", id: parent },
          entries: [entry(id, type, props)],
          rootIds: [id],
          newId: group.workspace.newId,
        }),
      );
    const tags = [...group.root.canvasInputs.values()].find(
      (record) => record.sourceId === TAGS,
    )!;
    const label = tags.children.find(
      (id) =>
        group.root.typeOf(group.root.canvasInputs.get(id)!) === "FieldLabel",
    )!;
    expect(group.box(label).width).toBe(176);
  });
});

/** Every text node data a record draws. */
const textsOf = (data: SkiaNodeData): NonNullable<SkiaNodeData["text"]>[] => [
  ...(data.text ? [data.text] : []),
  ...(data.children ?? []).flatMap(textsOf),
];

describe("남은 차이 (2026-12-30 2차)", () => {
  it("Meter 의 값 글자는 물려받은 줄 높이로 그린다", async () => {
    const meter = await open("Meter", { visual: { lineHeight: 2 } });
    const value = meter.all("MeterValue")[0]!;
    const [text] = textsOf(meter.canvas(value.id));
    expect(text!.lineHeight).toBe(Number(value.visual.fontSize) * 2);
  });

  it("Avatar 의 그림자 상자는 원이고, 작성한 정렬이 글자를 옮긴다", async () => {
    const avatar = await open("Avatar", {
      layout: { alignItems: "flex-end", justifyContent: "flex-start" },
      sizing: { height: 120 },
    });
    const data = avatar.canvas();
    expect(data.box!.borderRadius).toBe(data.width / 2);
    const [text] = textsOf(data);
    expect(text).toMatchObject({ align: "left", verticalAlign: "bottom" });
  });

  it("Rating 의 별은 자기 상자의 overflow 에 잘린다", async () => {
    const clipped = await open("Rating", { visual: { overflow: "hidden" } });
    const cuts = (data: SkiaNodeData): boolean =>
      !!data.clipPath || (data.children ?? []).some(cuts);
    expect(cuts(clipped.canvas())).toBe(true);
    expect(cuts((await open("Rating")).canvas())).toBe(false);
  });

  it("불러오는 중인 Select 는 화살표 앞에 회전 표시를 그리고 그 자리를 비운다", async () => {
    const select = await open("Select");
    const width = () => select.box(select.all("SelectValue")[0]!.id).width;
    const trigger = () => select.all("Button")[0]!;
    const arcs = (data: SkiaNodeData): number =>
      (data.arc ? 1 : 0) +
      (data.children ?? []).reduce((sum, child) => sum + arcs(child), 0);
    const idle = width();
    expect(arcs(select.canvas(trigger().id))).toBe(0);
    select.edit({ props: { loadingState: "loading" } });
    expect(idle - width()).toBeCloseTo(
      16 + Number(catalogBoxModel(trigger()).gap),
      1,
    );
    expect(arcs(select.canvas(trigger().id))).toBeGreaterThan(0);
    select.workspace.undo();
    expect(width()).toBe(idle);
    expect(arcs(select.canvas(trigger().id))).toBe(0);
  });

  it("오른쪽 정렬한 TokenField 는 끝 공백의 자리를 남긴다 (RAC 의 끝 U+200B)", async () => {
    const field = await open("TokenField", { visual: { textAlign: "right" } });
    const [text] = textsOf(field.canvas(field.all("TokenInput")[0]!.id));
    expect(text!.align).toBe("right");
    expect(text!.content).toMatch(/ \u200B$/);
  });

  it("요소 없는 Autocomplete 의 글꼴은 첫 컴포넌트가 이어받는다", async () => {
    const search = await open("Autocomplete", {
      visual: { fontFamily: "monospace" },
    });
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(
      renderCatalogDom(search.root, search.owner().id),
    );
    const field = host.querySelector<HTMLElement>(".react-aria-SearchField")!;
    expect(field.style.getPropertyValue("--font-sans")).toContain("monospace");
  });
});

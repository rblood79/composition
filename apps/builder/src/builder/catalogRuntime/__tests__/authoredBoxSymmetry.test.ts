// @vitest-environment jsdom
/**
 * 2026-12-30 전체 점검 — 작성한 상자 값 (배경 · 테두리 · 점선 · 그림자 · 투명도 · 크기) 이 두 화면에서 같은 자리에 나온다.
 * Canvas 는 노드 데이터, Preview 는 정적 마크업의 인라인 스타일을 읽는다.
 */
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { bindCatalogCanvas } from "../canvasBinding";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const OWNER = "project:node:owner" as NodeId;
const RED = "#e11d48";
const set = (values: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, { kind: "set", value }]),
  );
const BORDER = { borderWidth: 4, borderColor: RED, borderStyle: "solid" };
const DASHED = { borderWidth: 2, borderColor: RED, borderStyle: "dashed" };

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
});

async function open(
  type: string,
  visual: Record<string, unknown> = {},
  sizing: Record<string, unknown> = {},
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:authored-box" as const,
        name: "Authored box",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `authored-box-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: OWNER,
          definitionId: catalogPaletteDefinitionId(library, type),
          children: [],
          props: {},
          visual: set(visual),
          sizing: set(sizing),
          descendantOverrides: [],
        } as unknown as NodeEntry,
      ],
      rootIds: [OWNER],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const id = [...root.canvasInputs.values()].find(
    (record) => record.sourceId === OWNER,
  )!.id;
  const binding = bindCatalogCanvas(root, [...root.canvasInputs.keys()]);
  const canvas = getSkiaNode(id)! as SkiaNodeData;
  const canvasOf = (wanted: string) =>
    getSkiaNode(
      [...root.canvasInputs.values()].find(
        (record) => root.typeOf(record) === wanted,
      )!.id,
    )! as SkiaNodeData;
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, id));
  const dom = host.querySelector<HTMLElement>(`[data-catalog-id="${id}"]`);
  return {
    canvas,
    canvasOf,
    dom,
    host,
    done: () => {
      binding.dispose();
      workspace.dispose();
    },
  };
}

const hex = (color: ArrayLike<number> | undefined) =>
  color && color[3]! > 0
    ? `#${[0, 1, 2]
        .map((i) =>
          Math.round(color[i]! * 255)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`
    : undefined;

describe("작성한 상자 값 — Canvas", () => {
  it.each([
    "ListBox",
    "Card",
    "Form",
    "LinkButton",
    "Slider",
    "Icon",
    "Avatar",
    "StatusLight",
    "ProgressCircle",
    "Checkbox",
    "Switch",
    "Disclosure",
    "Calendar",
    "DatePicker",
    "Separator",
    "TextField",
  ])("%s: 점선 테두리는 작성한 두께 · 색의 점선", async (type) => {
    const { canvas, done } = await open(type, DASHED);
    expect(canvas.box?.strokeStyle).toBe("dashed");
    expect(hex(canvas.box?.strokeColor)).toBe(RED);
    expect(canvas.box?.strokeWidth).toBe(2);
    done();
  });

  it.each(["Calendar", "DatePicker", "Disclosure", "StatusLight", "Icon"])(
    "%s: 실선 테두리 4px",
    async (type) => {
      const { canvas, done } = await open(type, BORDER);
      expect(canvas.box?.strokeWidth).toBe(4);
      expect(canvas.box?.strokeStyle ?? "solid").toBe("solid");
      done();
    },
  );

  it("DropZone: 작성한 실선이 rule 의 점선을 이긴다", async () => {
    const { canvas, done } = await open("DropZone", BORDER);
    expect(canvas.box?.strokeStyle).toBe("solid");
    done();
  });

  it.each(["StatusLight", "ProgressCircle", "Checkbox", "Switch", "Icon"])(
    "%s: 배경은 표식이 아니라 상자에",
    async (type) => {
      const plain = await open(type);
      const { canvas, done } = await open(type, { fill: "#fde68a" });
      expect(hex(canvas.box?.fillColor)).toBe("#fde68a");
      expect(plain.canvas.box?.fillColor?.[3] ?? 0).toBe(0);
      expect(JSON.stringify(canvas.children ?? [])).not.toContain(
        JSON.stringify(canvas.box!.fillColor),
      );
      plain.done();
      done();
    },
  );

  it.each([
    "Dialog",
    "Popover",
    "Tooltip",
    "Menu",
    "ContextualHelp",
    "FileTrigger",
    "Autocomplete",
  ])("%s: 요소 없는 감싸개는 상자 값을 그리지 않는다", async (type) => {
    const { canvas, done } = await open(type, {
      ...BORDER,
      fill: "#fde68a",
      opacity: 0.4,
      boxShadow: "0 4px 12px rgba(0,0,0,.4)",
    });
    expect(canvas.box).toBeUndefined();
    expect(canvas.effects ?? []).toHaveLength(0);
    done();
  });

  it("Meter 값: 늘어난 칸의 위쪽 한 줄", async () => {
    const { canvasOf, done } = await open("Meter", {}, { height: 160 });
    const value = canvasOf("MeterValue").children!.find((c) => c.text)!.text!;
    expect(value.verticalAlign ?? "top").not.toBe("middle");
    expect(value.paddingTop).toBe(0);
    done();
  });

  it("ColorSwatch: 높이만 정해도 정사각", async () => {
    const { canvas, done } = await open("ColorSwatch", {}, { height: 160 });
    expect([canvas.width, canvas.height]).toEqual([160, 160]);
    done();
  });
});

describe("작성한 상자 값 — Preview", () => {
  it("StatusLight: 글자 크기 · 색은 root 의 것 — 작성값이 이긴다", async () => {
    const { dom, done } = await open("StatusLight", { fontSize: 24 });
    expect(dom!.style.fontSize).toBe("24px");
    expect(dom!.style.color).not.toBe("");
    expect(dom!.querySelector("span")!.style.fontSize).toBe("");
    done();
  });

  it.each(["ActionButton", "Button", "ToggleButton"])(
    "%s: 글자색",
    async (type) => {
      const { host, dom, done } = await open(type, { color: RED });
      expect(dom!.style.color, host.innerHTML).toBe("rgb(225, 29, 72)");
      done();
    },
  );

  it.each(["Checkbox", "Switch"])(
    "%s: 글자색이 버튼까지 간다",
    async (type) => {
      const { host, done } = await open(type, { color: RED });
      expect(
        host.querySelector<HTMLElement>(`.react-aria-${type}Button`)!.style
          .color,
      ).toBe("rgb(225, 29, 72)");
      done();
    },
  );

  it("ColorArea: 작성한 배경은 색 면에 섞이지 않는다", async () => {
    const { dom, done } = await open("ColorArea", { fill: "#fde68a" });
    expect(dom!.style.backgroundColor).not.toBe("rgb(253, 230, 138)");
    done();
  });

  it("ColorSwatch: 작성한 테두리가 기본 선을 대신한다", async () => {
    const { dom, done } = await open("ColorSwatch", BORDER);
    expect(dom!.style.borderWidth).toBe("4px");
    done();
  });
});

// @vitest-environment jsdom
/**
 * 미뤄 둔 목록 4번 (사용자 「S2처럼 맞추는것이 근본적인 문제 해결」 2026-12-06) — Disclosure 제목 버튼에 쓴 줄 높이.
 * S2 `Disclosure.tsx` `buttonStyles`: 제목 span 은 버튼의 글자 · 줄 높이를 물려받고 (`lineHeight: 'ui'` 는 버튼의 것),
 * 위아래 여백은 `centerPadding()` = (minHeight − 위아래 테두리 − 1lh) / 2 — 버튼 자기 줄 높이 기준.
 * - Canvas: 제목 Text 의 줄 = 버튼의 줄, 버튼 여백 = (minH − 줄 px) / 2 (0 아래로 가지 않음) → 행 높이 그대로.
 * - DOM: 버튼 inline 여백 = `calc((<min-height 식> - 1lh - 0px) / 2)` — 터치에서도 버튼 줄을 따른다.
 * - 쓰지 않으면 전과 같다 (시트의 여백 변수) · 직접 쓴 여백이 이긴다 · 모바일 층의 줄도 따른다.
 */
import "fake-indexeddb/auto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type { NodeEntry, NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBoxModel } from "../boxModel";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const DISCLOSURE = "project:node:disclosure" as NodeId;
const CENTER = "calc((calc(var(--catalog-token-size-unit) * 32 / 1) - 1lh - 0px) / 2)";

async function open() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: "project:project:disclosure-line" as const, name: "d" }),
      library,
    ),
    new CatalogStorage(indexedDB, `disclosure-line-${Math.random()}`),
    { engine: await nodeLayoutEngine(), viewport: { width: 1000, height: 800 }, autosaveSchedule: () => {} },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: DISCLOSURE,
          definitionId: catalogPaletteDefinitionId(library, "Disclosure"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [DISCLOSURE],
      newId: workspace.newId,
    }),
  );
  const trigger = () => {
    const root = workspace.root;
    return [...root.canvasInputs.values()].find(
      (r) => root.typeOf(r) === "Button" && r.props.slot === "trigger",
    )!;
  };
  const read = () => {
    const root = workspace.root;
    const button = trigger();
    const title = button.children
      .map((id) => root.canvasInputs.get(id)!)
      .find((r) => root.typeOf(r) === "Text")!;
    const host = document.createElement("div");
    const dom = [...root.domInputs.values()].find((r) => root.typeOf(r) === "Disclosure")!;
    host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, dom.id));
    const el = host.querySelector(`[data-catalog-id="${button.id}"]`) as HTMLElement;
    const titleEl = host.querySelector(`[data-catalog-id="${title.id}"]`) as HTMLElement;
    const box = catalogBoxModel(button);
    const geo = root.getGeometry([button.id, title.id]);
    // (jsdom measures no glyphs — the title's line is its line height × size, own or inherited.)
    const titleLine =
      Number(title.visual.fontSize ?? title.inheritedText?.fontSize) *
      Number(title.visual.lineHeight ?? title.inheritedText?.lineHeight);
    return {
      height: geo.get(button.id)!.height,
      titleHeight: Math.round(titleLine * 1000) / 1000,
      padding: [box.padding?.top, box.padding?.bottom],
      dom: [el.style.paddingTop, el.style.paddingBottom],
      titleLine: titleEl.style.lineHeight,
    };
  };
  const write = (visual: Record<string, unknown>, breakpoint?: "mobile") =>
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(trigger().id)!.target],
        ...(breakpoint ? { breakpoint } : {}),
        visual: Object.fromEntries(Object.entries(visual).map(([k, v]) => [k, { kind: "set", value: v }])),
      } as never),
    );
  const setDisclosure = (props: Record<string, string>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: DISCLOSURE }],
        props: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, { kind: "set", value: v }])),
      }),
    );
  return { workspace, read, write, setDisclosure };
}

describe("Disclosure 제목 버튼의 줄 높이 = S2 (제목이 물려받고 여백은 centerPadding)", () => {
  it("nothing written: as before — 32 tall, the sheet's padding, a 20 title line", async () => {
    const { workspace, read } = await open();
    try {
      expect(read()).toMatchObject({ height: 32, titleHeight: 20, padding: [6, 6], dom: ["", ""] });
    } finally {
      workspace.dispose();
    }
  });

  it("a written line 26: the title takes it, the padding centers it — still 32 (S2), the DOM pads by 1lh", async () => {
    const { workspace, read, write } = await open();
    try {
      write({ lineHeight: 26 / 16 });
      expect(read()).toMatchObject({ height: 32, titleHeight: 26, padding: [3, 3], dom: [CENTER, CENTER] });
    } finally {
      workspace.dispose();
    }
  });

  it("a line taller than the row: no padding, the row grows to the line", async () => {
    const { workspace, read, write } = await open();
    try {
      write({ lineHeight: 40 / 16 });
      // (The row's growth to the line is the live run's — jsdom measures no glyphs.)
      expect(read()).toMatchObject({ titleHeight: 40, padding: [0, 0] });
    } finally {
      workspace.dispose();
    }
  });

  it("a written padding wins over the centered one", async () => {
    const { workspace, read, write } = await open();
    try {
      write({ lineHeight: 26 / 16, paddingY: 10 });
      expect(read()).toMatchObject({ padding: [10, 10] });
    } finally {
      workspace.dispose();
    }
  });

  it("a line written on the mobile layer: at mobile", async () => {
    const { workspace, read, write } = await open();
    try {
      write({ lineHeight: 26 / 16 }, "mobile");
      workspace.setBreakpoint("mobile");
      expect(read()).toMatchObject({ height: 32, titleHeight: 26, padding: [3, 3], dom: [CENTER, CENTER] });
      workspace.setBreakpoint("desktop");
      expect(read()).toMatchObject({ height: 32, titleHeight: 20, padding: [6, 6], dom: ["", ""] });
    } finally {
      workspace.dispose();
    }
  });

  it("compact (row 24) with a line 26: no padding — the formula and px from the compact minimum", async () => {
    const { workspace, read, write, setDisclosure } = await open();
    try {
      setDisclosure({ density: "compact" });
      expect(read()).toMatchObject({ height: 24, padding: [2, 2], dom: ["", ""] });
      write({ lineHeight: 26 / 16 });
      const compact = "calc((calc(var(--catalog-token-size-unit) * 24 / 1) - 1lh - 0px) / 2)";
      expect(read()).toMatchObject({ titleHeight: 26, padding: [0, 0], dom: [compact, compact] });
    } finally {
      workspace.dispose();
    }
  });

  it("XL (row 48, title 20) with a line 30: padding 9", async () => {
    const { workspace, read, write, setDisclosure } = await open();
    try {
      setDisclosure({ size: "XL" });
      write({ lineHeight: 30 / 20 });
      const xl = "calc((calc(var(--catalog-token-size-unit) * 48 / 1) - 1lh - 0px) / 2)";
      expect(read()).toMatchObject({ height: 48, titleHeight: 30, padding: [9, 9], dom: [xl, xl] });
    } finally {
      workspace.dispose();
    }
  });

  it("a written minimum equal to the rule's (32): the same centered padding (Codex 종료 리뷰 2026-12-06)", async () => {
    const { workspace, read, write } = await open();
    try {
      write({ lineHeight: 26 / 16 });
      const before = read();
      // (The trigger's own minimum written in px — `sizing.minHeight`, the Styles panel's px.)
      workspace.execute(
        setFields({
          targets: [
            workspace.itemOfRecord(
              [...workspace.root.canvasInputs.values()].find(
                (r) => workspace.root.typeOf(r) === "Button" && r.props.slot === "trigger",
              )!.id,
            )!.target,
          ],
          sizing: { minHeight: { kind: "set", value: 32 } },
        } as never),
      );
      const after = read();
      expect(after.padding).toEqual(before.padding);
      expect(after.height).toBe(32);
      // (jsdom writes the same formula normalized — `calc(0.5 * (32px - 1lh - 0px))`.)
      for (const side of after.dom) expect(side).toMatch(/32px - 1lh - 0px/);
    } finally {
      workspace.dispose();
    }
  });

  it("a written minimum 0: no padding with the rule's line too — S2 `(0 − 1lh) / 2` clamps to 0", async () => {
    const { workspace, read } = await open();
    try {
      workspace.execute(
        setFields({
          targets: [
            workspace.itemOfRecord(
              [...workspace.root.canvasInputs.values()].find(
                (r) => workspace.root.typeOf(r) === "Button" && r.props.slot === "trigger",
              )!.id,
            )!.target,
          ],
          sizing: { minHeight: { kind: "set", value: 0 } },
        } as never),
      );
      const shown = read();
      expect(shown.padding).toEqual([0, 0]);
      for (const side of shown.dom) expect(side).toMatch(/0px - 1lh - 0px/);
    } finally {
      workspace.dispose();
    }
  });
});


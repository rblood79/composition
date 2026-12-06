// @vitest-environment jsdom
/**
 * 미뤄 둔 목록 5번 (사용자 「진행」 2026-12-06) — breakpoint 층마다 단위가 다른 최대 폭 · 높이. Styles 패널은 px 최대를
 * `sizing` 에, 그 밖 (`60%`) 을 `layout` 에 쓴다 (style-ssot §1). 층이 섞이면 뒤 층이 이긴다 — 기본 px 위 모바일
 * `60%` 도, 기본 `60%` 위 모바일 px 도. 종전에는 `layout` 값이 늘 이겨 두 번째가 모바일에서 `60%` 였다.
 * Canvas (엔진 입력) 와 DOM (inline) 이 같은 값을 읽는다 — page 의 frame (소유 노드) · 놓은 Button (instance).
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
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { catalogFieldsAt } from "../responsiveFields";
import { catalogStyleView } from "../styleFields";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const NODE = "project:node:boxed" as NodeId;

async function open(type: string) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:max-layers" as const,
        name: "max layers",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `max-layers-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: NODE,
          definitionId: catalogPaletteDefinitionId(library, type),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [NODE],
      newId: workspace.newId,
    }),
  );
  const record = () =>
    [...workspace.root.canvasInputs.values()].find((r) => r.sourceId === NODE)!;
  const read = () => {
    const root = workspace.root;
    const input = JSON.parse(root.getAppliedLayoutInput(record().id) ?? "{}") as {
      maxWidth?: string;
      maxHeight?: string;
      width?: string;
      height?: string;
    };
    const host = document.createElement("div");
    const dom = [...root.domInputs.values()].find((r) => r.sourceId === NODE)!;
    host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, dom.id));
    const element = host.querySelector(`[data-catalog-id="${dom.id}"]`) as HTMLElement;
    return {
      canvas: [input.maxWidth, input.maxHeight],
      dom: [element.style.maxWidth, element.style.maxHeight],
      size: {
        canvas: [input.width, input.height],
        dom: [element.style.width, element.style.height],
      },
    };
  };
  const write = (
    fields: {
      sizing?: Record<string, number>;
      layout?: Record<string, string>;
      visual?: Record<string, string>;
    },
    breakpoint?: "mobile",
  ) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: NODE }],
        ...(breakpoint ? { breakpoint } : {}),
        ...(fields.sizing
          ? {
              sizing: Object.fromEntries(
                Object.entries(fields.sizing).map(([k, v]) => [k, { kind: "set", value: v }]),
              ),
            }
          : {}),
        ...(fields.visual
          ? {
              visual: Object.fromEntries(
                Object.entries(fields.visual).map(([k, v]) => [k, { kind: "set", value: v }]),
              ),
            }
          : {}),
        ...(fields.layout
          ? {
              layout: Object.fromEntries(
                Object.entries(fields.layout).map(([k, v]) => [k, { kind: "set", value: v }]),
              ),
            }
          : {}),
      } as never),
    );
  return { workspace, read, write };
}

describe.each(["frame", "Button"])("%s: breakpoint layers of a mixed-unit maximum", (type) => {
  it("base px, mobile 60% — mobile 60%, desktop px (Canvas = DOM)", async () => {
    const { workspace, read, write } = await open(type);
    try {
      write({ sizing: { maxWidth: 300, maxHeight: 200 } });
      write({ layout: { maxWidth: "60%", maxHeight: "50%" } }, "mobile");
      workspace.setBreakpoint("mobile");
      expect(read()).toMatchObject({ canvas: ["60%", "50%"], dom: ["60%", "50%"] });
      workspace.setBreakpoint("desktop");
      expect(read()).toMatchObject({ canvas: ["300px", "200px"], dom: ["300px", "200px"] });
    } finally {
      workspace.dispose();
    }
  });

  it("base 60%, mobile px — mobile px, desktop 60% (Canvas = DOM)", async () => {
    const { workspace, read, write } = await open(type);
    try {
      write({ layout: { maxWidth: "60%", maxHeight: "50%" } });
      write({ sizing: { maxWidth: 300, maxHeight: 200 } }, "mobile");
      workspace.setBreakpoint("mobile");
      expect(read()).toMatchObject({ canvas: ["300px", "200px"], dom: ["300px", "200px"] });
      workspace.setBreakpoint("desktop");
      expect(read()).toMatchObject({ canvas: ["60%", "50%"], dom: ["60%", "50%"] });
    } finally {
      workspace.dispose();
    }
  });
});

describe.each(["frame", "Button"])(
  "%s: breakpoint layers of a mixed-unit width · height (사용자 「넓혀서」 2026-12-06)",
  (type) => {
    it("base px, mobile 100% · fit-content — mobile the keyword, desktop px (Canvas = DOM)", async () => {
      const { workspace, read, write } = await open(type);
      try {
        write({ sizing: { width: 300, height: 60 } });
        write({ visual: { width: "100%", height: "fit-content" } }, "mobile");
        workspace.setBreakpoint("mobile");
        expect(read().size).toEqual({
          canvas: ["100%", "fit-content"],
          dom: ["100%", "fit-content"],
        });
        workspace.setBreakpoint("desktop");
        expect(read().size).toEqual({
          canvas: ["300px", "60px"],
          dom: ["300px", "60px"],
        });
      } finally {
        workspace.dispose();
      }
    });

    it("base 100% · fit-content, mobile px — mobile px, desktop the keyword (Canvas = DOM)", async () => {
      const { workspace, read, write } = await open(type);
      try {
        write({ visual: { width: "100%", height: "fit-content" } });
        write({ sizing: { width: 300, height: 60 } }, "mobile");
        workspace.setBreakpoint("mobile");
        expect(read().size).toEqual({
          canvas: ["300px", "60px"],
          dom: ["300px", "60px"],
        });
        workspace.setBreakpoint("desktop");
        expect(read().size).toEqual({
          canvas: ["100%", "fit-content"],
          dom: ["100%", "fit-content"],
        });
      } finally {
        workspace.dispose();
      }
    });
  },
);

describe("a px cleared on a later layer (`set null`) — the other field's value stays (Codex 종료 리뷰 2026-12-06)", () => {
  it("base 50%, tablet 300px, mobile px cleared — mobile 50%, tablet 300px", async () => {
    const { workspace, read, write } = await open("frame");
    try {
      write({ visual: { width: "50%" } });
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: NODE }],
          breakpoint: "tablet",
          sizing: { width: { kind: "set", value: 300 } },
        } as never),
      );
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: NODE }],
          breakpoint: "mobile",
          sizing: { width: { kind: "set", value: null } },
        } as never),
      );
      workspace.setBreakpoint("mobile");
      expect(read().size.canvas[0]).toBe("50%");
      expect(read().size.dom[0]).toBe("50%");
      workspace.setBreakpoint("tablet");
      expect(read().size.canvas[0]).toBe("300px");
    } finally {
      workspace.dispose();
    }
  });
});

describe("the Styles panel's written value at a breakpoint (`catalogFieldsAt`) — the same last layer", () => {
  const set = <T,>(value: T) => ({ kind: "set" as const, value });
  const shown = (own: Parameters<typeof catalogFieldsAt>[0], breakpoint: "desktop" | "mobile") => {
    const style = catalogStyleView(catalogFieldsAt(own, breakpoint));
    return [style.maxWidth, style.maxHeight];
  };
  it("base px, mobile 60% — mobile shows 60%, desktop px", () => {
    const own = {
      visual: {},
      layout: {},
      sizing: { maxWidth: set(300), maxHeight: set(200) },
      responsive: { mobile: { layout: { maxWidth: set("60%"), maxHeight: set("50%") } } },
    } as never;
    expect(shown(own, "mobile")).toEqual(["60%", "50%"]);
    expect(shown(own, "desktop")).toEqual(["300px", "200px"]);
  });
  it("base 60%, mobile px — mobile shows px, desktop 60%", () => {
    const own = {
      visual: {},
      layout: { maxWidth: set("60%"), maxHeight: set("50%") },
      sizing: {},
      responsive: { mobile: { sizing: { maxWidth: set(300), maxHeight: set(200) } } },
    } as never;
    expect(shown(own, "mobile")).toEqual(["300px", "200px"]);
    expect(shown(own, "desktop")).toEqual(["60%", "50%"]);
  });
});

describe("the Styles panel's written width · height at a breakpoint — the same last layer", () => {
  const set = <T,>(value: T) => ({ kind: "set" as const, value });
  const shown = (own: Parameters<typeof catalogFieldsAt>[0], breakpoint: "desktop" | "mobile") => {
    const style = catalogStyleView(catalogFieldsAt(own, breakpoint));
    return [style.width, style.height];
  };
  it("base px, mobile 100% — mobile 100%; base 100%, mobile px — mobile px", () => {
    expect(
      shown(
        {
          visual: {},
          layout: {},
          sizing: { width: set(300), height: set(60) },
          responsive: { mobile: { visual: { width: set("100%"), height: set("50%") } } },
        } as never,
        "mobile",
      ),
    ).toEqual(["100%", "50%"]);
    expect(
      shown(
        {
          visual: { width: set("100%"), height: set("50%") },
          layout: {},
          sizing: {},
          responsive: { mobile: { sizing: { width: set(300), height: set(60) } } },
        } as never,
        "mobile",
      ),
    ).toEqual(["300px", "60px"]);
  });
});

describe("the panel's value at a breakpoint after a px cleared on a later layer — as drawn (Codex 종료 리뷰 2026-12-06)", () => {
  const set = <T,>(value: T) => ({ kind: "set" as const, value });
  it("base 50%, tablet 300px, mobile px cleared — mobile shows 50%, tablet 300px", () => {
    const own = {
      visual: { width: set("50%") },
      layout: {},
      sizing: {},
      responsive: {
        tablet: { sizing: { width: set(300) } },
        mobile: { sizing: { width: set(null) } },
      },
    } as never;
    expect(catalogStyleView(catalogFieldsAt(own, "mobile")).width).toBe("50%");
    expect(catalogStyleView(catalogFieldsAt(own, "tablet")).width).toBe("300px");
  });
});


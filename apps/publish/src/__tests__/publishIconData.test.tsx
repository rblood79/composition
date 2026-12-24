// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NodeEntry } from "../../../../packages/shared/src/catalog/document/types";

// Publish 는 아이콘 전체를 싣지 않는다 — 기본 묶음 + 프로젝트 파일이 싣고 온 것, 나머지는 필요할 때.
// 등록부는 모듈 상태라 테스트마다 새로 읽고, 「전체」 chunk 는 이 표로 바꿔 언제 불렀는지 센다.
const FULL = {
  rocket: { paths: ["M-rocket"] },
  "chevron-down": { paths: ["M-chevron"] },
};
const FULL_MODULE =
  "../../../../packages/rendering/src/icons/lucideIconData.generated";
const fullLoads = vi.fn();
let releaseFull: () => void = () => {};

const ICON = '[data-catalog-id$="::project:node:glyph"]';

async function publish(iconName: string, shipped?: Record<string, unknown>) {
  const { publicationFixture } = await import("./publicationFixture");
  const { loadedCatalogContent } = await import("../catalogProject");
  const { createPublishedSession } = await import("../catalogSession");
  const { CatalogPreviewView } =
    await import("../../../../packages/shared/src/catalog/runtime/domView");
  const { catalogProjectContent } =
    await import("../../../../packages/shared/src/catalog/runtime/exchange");
  const { library, graph } = await publicationFixture();
  const exported = graph.exportDocument();
  const body = exported.entries["project:node:body"] as NodeEntry;
  const content = catalogProjectContent(graph);
  content.document = {
    ...exported,
    entries: {
      ...exported.entries,
      [body.id]: { ...body, children: ["project:node:glyph"] },
      "project:node:glyph": {
        ...body,
        id: "project:node:glyph",
        definitionId: "lib:definition:type-Icon",
        children: [],
        props: { iconName: { kind: "set", value: iconName } },
      },
    },
  };
  if (shipped) content.icons = { version: 1, lucide: shipped };
  const project = loadedCatalogContent(content, library, new Map());
  const session = createPublishedSession(project, library);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<CatalogPreviewView session={session} />));
  mounted.push({ root, host, dispose: () => project.dispose() });
  return host;
}

const mounted: { root: Root; host: HTMLElement; dispose: () => void }[] = [];

beforeEach(() => {
  vi.resetModules();
  fullLoads.mockClear();
  const gate = new Promise<void>((resolve) => {
    releaseFull = resolve;
  });
  vi.doMock(FULL_MODULE, async () => {
    fullLoads();
    await gate;
    return {
      LUCIDE_ICON_DATA: FULL,
      LUCIDE_ALIASES: { ship: "rocket" },
      LUCIDE_ICON_NAMES: Object.keys(FULL),
    };
  });
});

afterEach(async () => {
  for (const { root, host, dispose } of mounted.splice(0)) {
    await act(async () => root.unmount());
    host.remove();
    dispose();
  }
  vi.doUnmock(FULL_MODULE);
});

// (테스트마다 모듈을 새로 읽어 library 를 다시 만든다 — 전체 실행의 부하에서 기본 5 s 를 넘는다.)
describe("Publish 의 아이콘 데이터", { timeout: 30_000 }, () => {
  it("파일이 싣고 온 아이콘은 바로 그리고 전체를 부르지 않는다", async () => {
    const host = await publish("rocket", { rocket: { paths: ["M-shipped"] } });
    expect(host.querySelector(`${ICON} path`)?.getAttribute("d")).toBe(
      "M-shipped",
    );
    expect(fullLoads).not.toHaveBeenCalled();
  });

  it("기본 묶음의 아이콘 (원본 template · runtime 이 쓰는 이름) 은 파일 없이도 바로 그린다", async () => {
    const host = await publish("chevron-down");
    expect(host.querySelector(`${ICON} path`)).not.toBeNull();
    expect(host.querySelector(`${ICON} path`)?.getAttribute("d")).not.toBe(
      "M-chevron",
    );
    expect(fullLoads).not.toHaveBeenCalled();
  });

  it("채워지지 않은 자리 (`{icon}`) 는 그리지 않고 전체도 부르지 않는다", async () => {
    const host = await publish("{icon}");
    expect(host.querySelector(ICON)).toBeNull();
    expect(fullLoads).not.toHaveBeenCalled();
  });

  it("싣고 오지 않은 아이콘은 자리를 잡아 두고, 전체가 오면 그린다", async () => {
    const host = await publish("rocket");
    const box = host.querySelector(ICON);
    expect(box).not.toBeNull();
    expect(host.querySelector(`${ICON} svg`)).toBeNull();
    expect(fullLoads).toHaveBeenCalledTimes(1);
    await act(async () => {
      releaseFull();
      await vi.waitFor(() =>
        expect(host.querySelector(`${ICON} path`)).not.toBeNull(),
      );
    });
    expect(host.querySelector(`${ICON} path`)?.getAttribute("d")).toBe(
      "M-rocket",
    );
    // 글리프만 채운다 — 화면을 다시 만들지 않는다 (입력 중인 값 · 열린 overlay 가 그대로).
    expect(host.querySelector(ICON)).toBe(box);
    expect(fullLoads).toHaveBeenCalledTimes(1);
  });

  it("전체에도 없는 이름은 전체가 온 뒤 자리를 거둔다", async () => {
    const host = await publish("not-an-icon");
    expect(host.querySelector(ICON)).not.toBeNull();
    await act(async () => {
      releaseFull();
      await vi.waitFor(() => expect(host.querySelector(ICON)).toBeNull());
    });
  });

  it("형식이 다른 아이콘 묶음을 실은 파일은 거절한다", async () => {
    await expect(publish("rocket", { rocket: { paths: "M" } })).rejects.toThrow(
      "INVALID_PROJECT_DATA:icons",
    );
  });
});

// @vitest-environment jsdom
/**
 * Publish 는 사용자의 페이지만 그린다 (사용자 결정 2026-12-11) — 페이지가 여럿이어도 자동 메뉴가 없고,
 * 페이지는 앱 root 의 바로 아래 자식이다 (Builder Preview 와 같은 구조).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  buildCatalogProjectJson,
  catalogProjectContent,
} from "../../../../packages/shared/src/catalog/runtime/exchange";
import type {
  NodeEntry,
  PageEntry,
  ProjectEntry,
} from "../../../../packages/shared/src/catalog/document/types";
import { publicationFixture } from "./publicationFixture";

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

async function twoPageProject() {
  const { graph } = await publicationFixture();
  const content = catalogProjectContent(graph);
  const { entries } = content.document;
  const project = entries["project:project:publish"] as ProjectEntry;
  const home = entries["project:page:home"] as PageEntry;
  const body = entries["project:node:body"] as NodeEntry;
  content.document = {
    ...content.document,
    entries: {
      ...entries,
      [project.id]: {
        ...project,
        pageIds: [home.id, "project:page:about"],
      },
      "project:page:about": {
        ...home,
        id: "project:page:about",
        route: "/about",
        name: "About",
        children: ["project:node:about-body"],
      },
      "project:node:about-body": { ...body, id: "project:node:about-body" },
    },
  };
  return buildCatalogProjectJson(content, async () => null);
}

it("여러 페이지 프로젝트도 페이지만 root 바로 아래에 그리고 주소로 페이지를 옮긴다", async () => {
  const text = await twoPageProject();
  vi.stubGlobal("fetch", async () => new Response(text));
  await act(async () => root.render(<App />));
  await vi.waitFor(
    async () => {
      await act(async () => {});
      expect(host.querySelector(".react-aria-Body")).not.toBeNull();
    },
    { timeout: 20_000 },
  );
  const shown = () => host.firstElementChild!.getAttribute("data-catalog-id");
  expect(host.children).toHaveLength(1);
  expect(shown()).toMatch(/project:node:body$/);
  expect(document.querySelector("nav, [role=tablist]")).toBeNull();
  expect(host.querySelector("input[type=file]")).toBeNull();

  await act(async () => {
    location.hash = "#/about";
    window.dispatchEvent(new Event("hashchange"));
  });
  expect(host.children).toHaveLength(1);
  expect(shown()).toMatch(/project:node:about-body$/);
}, 30_000);

it("프로젝트가 없거나 열지 못하면 파일을 고르는 버튼이 있다", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
  await act(async () => root.render(<App />));
  await vi.waitFor(
    async () => {
      await act(async () => {});
      expect(host.querySelector("[role=alert]")).not.toBeNull();
    },
    { timeout: 20_000 },
  );
  const alert = host.querySelector("[role=alert]")!;
  const input = alert.querySelector<HTMLInputElement>("input[type=file]")!;
  const picked = vi.spyOn(input, "click");
  alert.querySelector("button")!.click();
  expect(picked).toHaveBeenCalledOnce();
  expect(input.isConnected).toBe(true);
}, 30_000);

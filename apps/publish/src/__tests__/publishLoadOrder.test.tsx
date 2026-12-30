// @vitest-environment jsdom
/**
 * ADR-353 결정 1 — 부팅 순서는 「프로젝트 파일 → library → 문서 검증 → session → 첫 화면」 이다. 파일을 먼저 읽어야
 * 문서가 쓰는 것으로 library 범위를 정할 수 있고, 첫 요청은 진입 HTML 이 JS 와 나란히 시작해 둔 것을 쓴다.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "../App";
import { CATALOG_PROJECT_REQUEST_KEY } from "../catalogProject";
import {
  buildCatalogProjectJson,
  catalogProjectContent,
} from "../../../../packages/shared/src/catalog/runtime/exchange";
import { publicationFixture } from "./publicationFixture";

/** 호출 순서 — 프로젝트 요청 (`project:<주소>`) 과 library 준비 (`library`). */
const order = vi.hoisted(() => [] as string[]);

vi.mock(
  "../../../../packages/shared/src/catalog/designSystem/library",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../../../packages/shared/src/catalog/designSystem/library")
      >();
    return {
      ...actual,
      prepareDesignSystemLibrary: (
        ...args: Parameters<typeof actual.prepareDesignSystemLibrary>
      ) => {
        order.push("library");
        return actual.prepareDesignSystemLibrary(...args);
      },
    };
  },
);

const scope = window as unknown as {
  [CATALOG_PROJECT_REQUEST_KEY]?: { url: string; response: Promise<Response> };
};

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
  scope[CATALOG_PROJECT_REQUEST_KEY] = undefined;
  vi.unstubAllGlobals();
});

async function projectText() {
  const { graph } = await publicationFixture();
  return buildCatalogProjectJson(
    catalogProjectContent(graph),
    async () => null,
  );
}

const drawn = () =>
  vi.waitFor(
    async () => {
      await act(async () => {});
      expect(host.querySelector(".react-aria-Body")).not.toBeNull();
    },
    { timeout: 20_000 },
  );

it("프로젝트 요청이 library 준비보다 먼저 나가고, library 는 파일이 온 뒤에 준비한다", async () => {
  const text = await projectText();
  const target = new URL("/project/manifest.json", location.href).href;
  let answer!: (response: Response) => void;
  vi.stubGlobal("fetch", (url: unknown) => {
    order.push(`project:${String(url)}`);
    return new Promise<Response>((resolve) => {
      answer = resolve;
    });
  });
  order.length = 0;
  await act(async () => root.render(<App />));
  await vi.waitFor(() => expect(order).toEqual([`project:${target}`]));
  // 응답이 오기 전에는 library 를 준비하지 않는다 — 무엇을 준비할지는 파일이 정한다.
  await act(async () => {});
  await new Promise((done) => setTimeout(done, 20));
  expect(order).toEqual([`project:${target}`]);

  answer(new Response(text));
  await drawn();
  expect(order.slice(0, 2)).toEqual([`project:${target}`, "library"]);
}, 30_000);

it("진입 HTML 이 걸어 둔 요청을 쓰고 같은 주소를 다시 요청하지 않는다", async () => {
  const text = await projectText();
  history.replaceState(null, "", "/?project=sites/a/");
  const target = new URL("sites/a/manifest.json", location.href).href;
  const fetcher = vi.fn(async () => new Response("", { status: 500 }));
  vi.stubGlobal("fetch", fetcher);
  scope[CATALOG_PROJECT_REQUEST_KEY] = {
    url: target,
    response: Promise.resolve(new Response(text)),
  };
  await act(async () => root.render(<App />));
  await drawn();
  expect(fetcher).not.toHaveBeenCalled();
  expect(scope[CATALOG_PROJECT_REQUEST_KEY]).toBeUndefined();
  expect(host.querySelector("[role=alert]")).toBeNull();
}, 30_000);

it.each([
  ["걸어 둔 요청", true],
  ["앱의 요청", false],
])(
  "?project= 가 없고 /project/manifest.json 이 404 면 (%s) 오류 없이 파일을 고르는 화면이다",
  async (_name, early) => {
    const missing = () => new Response("", { status: 404 });
    const fetcher = vi.fn(async () => missing());
    vi.stubGlobal("fetch", fetcher);
    if (early)
      scope[CATALOG_PROJECT_REQUEST_KEY] = {
        url: new URL("/project/manifest.json", location.href).href,
        response: Promise.resolve(missing()),
      };
    await act(async () => root.render(<App />));
    await vi.waitFor(
      async () => {
        await act(async () => {});
        expect(host.querySelector(".publish-upload")).not.toBeNull();
      },
      { timeout: 20_000 },
    );
    expect(fetcher).toHaveBeenCalledTimes(early ? 0 : 1);
    expect(host.querySelector("[role=alert]")).toBeNull();
    expect(host.querySelector("[role=status]")).toBeNull();
    expect(host.querySelector("input[type=file]")).not.toBeNull();
  },
  30_000,
);

it("?project= 를 준 주소가 404 면 걸어 둔 요청이어도 지금처럼 오류를 보인다", async () => {
  history.replaceState(null, "", "/?project=missing.json");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}")),
  );
  scope[CATALOG_PROJECT_REQUEST_KEY] = {
    url: new URL("missing.json", location.href).href,
    response: Promise.resolve(new Response("", { status: 404 })),
  };
  await act(async () => root.render(<App />));
  await vi.waitFor(
    async () => {
      await act(async () => {});
      expect(host.querySelector("[role=alert]")).not.toBeNull();
    },
    { timeout: 20_000 },
  );
  expect(host.querySelector("[role=alert]")!.textContent).toContain(
    "PROJECT_HTTP_404",
  );
}, 30_000);

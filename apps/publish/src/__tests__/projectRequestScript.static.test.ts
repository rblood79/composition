/**
 * ADR-353 결정 1 — 프로젝트 파일 요청은 JS 와 나란히 시작한다. 진입 모듈은 정적 import 가 모두 도착한 뒤에야
 * 실행되므로, 두 진입 HTML (배포 `apps/builder/publish/index.html` · dev `apps/publish/index.html`) 의 classic
 * inline script 가 첫 요청을 시작해 `window` 에 걸어 둔다. 그 주소는 앱이 요청하는 주소
 * (`catalogProjectRequestUrl`) 와 글자까지 같아야 한다 — 다르면 앱은 걸어 둔 것을 쓰지 않고 한 번 더 요청한다.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BUNDLE_MARK,
  CATALOG_PROJECT_REQUEST_KEY,
  catalogProjectRequestUrl,
  publishedProjectSource,
} from "../catalogProject";

const ENTRIES = {
  deploy: resolve(import.meta.dirname, "../../../builder/publish/index.html"),
  dev: resolve(import.meta.dirname, "../../index.html"),
};

/** 속성 없는 `<script>` (classic · inline) 의 본문들. */
const inlineScripts = (html: string) =>
  [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);

interface HeldRequest {
  url: string;
  response: Promise<Response>;
}

/** script 본문을 가짜 `window` · `document` · `location` · `fetch` 로 실행한다 (`delivered` — 납품 묶음의 표시). */
function run(
  body: string,
  href: string,
  response?: Promise<Response>,
  delivered = false,
) {
  /** fetch 호출마다의 인자 전체 — 앱의 `fetch(target, { cache: "no-store" })` 과 같은 요청이다. */
  const requested: unknown[][] = [];
  const answer = response ?? new Promise<Response>(() => {});
  const window: Record<string, unknown> = {};
  const location = new URL(href);
  const fetch = (...args: unknown[]) => {
    requested.push(args);
    return answer;
  };
  const document = {
    querySelector: (selector: string) =>
      delivered && selector === `meta[name="${BUNDLE_MARK}"]` ? {} : null,
  };
  new Function("window", "document", "location", "fetch", body)(
    window,
    document,
    location,
    fetch,
  );
  return {
    requested,
    answer,
    held: window[CATALOG_PROJECT_REQUEST_KEY] as HeldRequest | undefined,
    keys: Object.keys(window),
  };
}

const sourceOf = (href: string, delivered = false) =>
  publishedProjectSource(new URL(href).search, delivered);

const page = "https://site.test/composition/publish/";
const withProject = (project: string, hash = "") =>
  `${page}?project=${encodeURIComponent(project)}${hash}`;

const CASES: [name: string, href: string, expected: string][] = [
  ["?project= 없음", page, `${page}project/manifest.json`],
  ["?project= 없음 · hash", `${page}#/about`, `${page}project/manifest.json`],
  [
    "상대 경로",
    withProject("sites/a/project.json"),
    "https://site.test/composition/publish/sites/a/project.json",
  ],
  [
    "상대 경로 · hash",
    withProject("project.json", "#/about?x=1"),
    "https://site.test/composition/publish/project.json",
  ],
  [
    "root 기준 경로",
    withProject("/sites/a/site.zip"),
    "https://site.test/sites/a/site.zip",
  ],
  [
    "절대 URL",
    withProject("https://cdn.test/x/site.zip?v=2"),
    "https://cdn.test/x/site.zip?v=2",
  ],
  [
    "`/` 로 끝나는 상대 주소",
    withProject("../sites/a/"),
    "https://site.test/composition/sites/a/manifest.json",
  ],
  [
    "`/` 로 끝나는 절대 주소",
    withProject("https://cdn.test/x/"),
    "https://cdn.test/x/manifest.json",
  ],
  [
    "blob: 주소",
    withProject("blob:https://site.test/0b0e6a7c-1f1c-4d1e-9a52-3c7f0a1d2e3f"),
    "blob:https://site.test/0b0e6a7c-1f1c-4d1e-9a52-3c7f0a1d2e3f",
  ],
  [
    "dev 서버 root",
    "http://localhost:3001/?project=/project.json",
    "http://localhost:3001/project.json",
  ],
];

describe.each(Object.entries(ENTRIES))("진입 HTML (%s)", (_name, path) => {
  const html = readFileSync(path, "utf8");
  const [body] = inlineScripts(html);

  it("classic inline script 하나가 <head> 안, module script 앞에 있다", () => {
    expect(inlineScripts(html)).toHaveLength(1);
    const at = html.indexOf("<script>");
    // 빌드는 CSS `<link>` 와 진입 module script 를 `</head>` 바로 앞에 넣는다. inline script 가 그 뒤에 오면
    // 시트를 다 받을 때까지 실행이 미뤄진다 (script 를 막는 stylesheet) — <head> 안에 있어야 그 앞이다.
    expect(at).toBeGreaterThan(html.indexOf("<head>"));
    expect(at).toBeLessThan(html.indexOf("</head>"));
    expect(at).toBeLessThan(html.indexOf('<script type="module"'));
    expect(html.match(/<script type="module"/g)).toHaveLength(1);
  });

  it.each(CASES)(
    "%s — 앱과 같은 주소를 요청해 걸어 둔다",
    (_case, href, expected) => {
      const { requested, answer, held, keys } = run(body, href);
      expect(catalogProjectRequestUrl(sourceOf(href), href)).toBe(expected);
      expect(requested).toEqual([[expected, { cache: "no-store" }]]);
      expect(keys).toEqual([CATALOG_PROJECT_REQUEST_KEY]);
      expect(held?.url).toBe(expected);
      // 읽는 쪽이 받는 것은 그 요청의 응답이다 (answer 는 끝나지 않는 promise — 아직 대기 중).
      expect(held?.response).toBeInstanceOf(Promise);
      void answer;
    },
  );

  // ADR-356 결정 17 · R17
  it.each(CASES)(
    "납품 묶음 · %s — 주소의 query 와 무관하게 묶음의 프로젝트를 요청한다",
    (_case, href) => {
      const expected = new URL("project/manifest.json", href).href;
      const { requested, held } = run(body, href, undefined, true);
      expect(catalogProjectRequestUrl(sourceOf(href, true), href)).toBe(
        expected,
      );
      expect(requested).toEqual([[expected, { cache: "no-store" }]]);
      expect(held?.url).toBe(expected);
    },
  );

  it("본문까지 미리 받아 같은 status · header · 바이트의 응답으로 걸어 둔다", async () => {
    const original = new Response("project-bytes", {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    const { held } = run(body, page, Promise.resolve(original));
    const response = await held!.response;
    // (앱이 읽기 전에 본문 수신이 끝나 있다 — 걸어 둔 응답은 받은 바이트로 다시 만든 것)
    expect(original.bodyUsed).toBe(true);
    expect(response.ok).toBe(true);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(new TextDecoder().decode(await response.arrayBuffer())).toBe(
      "project-bytes",
    );
    const missing = run(
      body,
      page,
      Promise.resolve(new Response(null, { status: 404 })),
    );
    expect((await missing.held!.response).status).toBe(404);
  });

  it("요청이 거절돼도 unhandledrejection 을 내지 않는다 — 걸어 둔 promise 는 거절 그대로다", async () => {
    const unhandled: unknown[] = [];
    const listen = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", listen);
    try {
      const failure = new TypeError("Failed to fetch");
      const { held } = run(body, page, Promise.reject(failure));
      await new Promise((done) => setTimeout(done, 20));
      expect(unhandled).toEqual([]);
      await expect(held!.response).rejects.toBe(failure);
    } finally {
      process.off("unhandledRejection", listen);
    }
  });

  it("풀 수 없는 주소면 던지지 않고 아무것도 걸지 않는다 — 오류는 앱이 지금처럼 낸다", () => {
    const href = `${page}?project=${encodeURIComponent("http://[")}`;
    expect(() => catalogProjectRequestUrl(sourceOf(href), href)).toThrow();
    const { requested, held } = run(body, href);
    expect(requested).toEqual([]);
    expect(held).toBeUndefined();
  });
});

it("두 진입 HTML 의 inline script 본문이 같다", () => {
  const [deploy, dev] = Object.values(ENTRIES).map(
    (path) => inlineScripts(readFileSync(path, "utf8"))[0],
  );
  expect(deploy).toBeTruthy();
  expect(deploy).toBe(dev);
});

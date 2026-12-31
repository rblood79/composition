// @vitest-environment jsdom
/** ADR-356 §3 · §8 · §9 — what a delivered folder holds. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { buildBundle } from "../buildBundle";
import { checkBundle } from "../bundleChecks";
import { bundleEntryHtml } from "../bundleEntry";
import { isBundlePath, parseBundleRecord, encodeJson } from "../bundleRecord";
import { bundleZip } from "../bundleZip";
import {
  contentOf,
  endpoint,
  ENTRY_HTML,
  hashOf,
  runtimeOf,
  server,
} from "./deliveryFixture";

const NONE = { blocked: [], notices: [] };
const build = (own: Partial<Parameters<typeof buildBundle>[0]> = {}) =>
  buildBundle({
    content: contentOf({ s: server() }),
    readAsset: async () => null,
    runtime: runtimeOf(),
    checks: NONE,
    ...own,
  });
const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes);

describe("묶음", () => {
  it.each(["endpoint", "interaction"])(
    "최상위 JSON 문자열 인증값은 내보내지 않는다 — %s",
    async (kind) => {
      const body = JSON.stringify("Bearer MOCK-STRING");
      const content = contentOf({
        s: server(),
        e: endpoint(
          kind === "endpoint" ? { bodyType: "json", bodyTemplate: body } : {},
        ),
        ...(kind === "interaction"
          ? {
              rule: {
                kind: "interaction",
                actions: [{ opcode: "callEndpoint", endpointId: "e", body }],
              },
            }
          : {}),
      });
      const checks = checkBundle({
        content,
        missingAssets: new Set(),
        outsideFonts: [],
        unsetRules: 0,
      });
      expect(checks.blocked.map(({ id }) => id)).toEqual(["credential"]);
      expect(JSON.stringify(checks)).not.toContain("MOCK-STRING");
      await expect(build({ content, checks })).rejects.toThrow(
        "BUNDLE_BLOCKED",
      );
    },
  );

  it("기록의 파일이 모두 있고 해시가 같다 — 기록 자신과 config.json 은 목록에 없다", async () => {
    const bundle = await build();
    expect(bundle.record.files.map(({ path }) => path)).toEqual(
      [...bundle.files.keys()].sort(),
    );
    for (const { path, sha256, bytes } of bundle.record.files) {
      const own = bundle.files.get(path)!;
      expect(own.byteLength).toBe(bytes);
      expect(createHash("sha256").update(own).digest("hex")).toBe(sha256);
      expect(isBundlePath(path)).toBe(true);
    }
    expect(bundle.files.has("config.json")).toBe(false);
    expect(bundle.files.has("bundle.json")).toBe(false);
    expect(bundle.record).toMatchObject({
      runtime: { buildId: "build" },
      project: { id: "project:p", name: "Site", revision: 7 },
    });
  });

  it("zip 에는 그 파일들과 config.json · bundle.json 만 있다", async () => {
    const bundle = await build();
    const folder = mkdtempSync(join(tmpdir(), "delivery-"));
    try {
      writeFileSync(
        join(folder, "b.zip"),
        Buffer.from(await (await bundleZip(bundle)).arrayBuffer()),
      );
      execFileSync("unzip", ["-q", "b.zip", "-d", "out"], { cwd: folder });
      const out = join(folder, "out");
      const paths = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((item) => item.isFile())
        .map((item) => relative(out, join(item.parentPath, item.name)));
      expect(paths.sort()).toEqual(
        [...bundle.files.keys(), "config.json", "bundle.json"].sort(),
      );
      for (const [path, bytes] of bundle.files)
        expect(readFileSync(join(out, path)).equals(bytes)).toBe(true);
      expect(readFileSync(join(out, "config.json")).equals(bundle.config)).toBe(
        true,
      );
      expect(parseBundleRecord(readFileSync(join(out, "bundle.json")))).toEqual(
        bundle.record,
      );
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  it("config.json 은 API 서버마다 만드는 동안의 값이다 — 서버가 없어도 있다", async () => {
    expect(JSON.parse(text((await build()).config))).toEqual({
      formatVersion: 1,
      apiServers: {
        main: {
          baseUrl: "https://dev.example/api",
          credentials: "same-origin",
        },
      },
    });
    const none = await build({ content: contentOf() });
    expect(JSON.parse(text(none.config))).toEqual({
      formatVersion: 1,
      apiServers: {},
    });
  });

  it("같은 입력이면 내보낸 시각을 뺀 모든 바이트가 같다 — 열어 둔 페이지는 상관없다", async () => {
    const a = await build({ exportedAt: "2026-12-31T00:00:00Z" });
    const content = contentOf({ s: server() });
    content.currentPageId = "project:page:other";
    const b = await build({ content, exportedAt: "2027-01-01T00:00:00Z" });
    expect(b.record.files).toEqual(a.record.files);
    expect(
      JSON.parse(text(a.files.get("project/manifest.json"))).editor,
    ).toEqual({ currentPageId: null });
  });

  it("자산은 project/assets/ 에 있고 파일 이름을 적지 않는다", async () => {
    const hash = await hashOf("font");
    const bundle = await build({
      content: contentOf(
        {},
        {},
        {
          fontRegistry: {
            version: 2,
            faces: [
              {
                id: "f",
                family: "Own",
                source: { url: `asset:sha256-${hash}` },
              },
            ],
          },
        },
      ),
      readAsset: async () => ({
        bytes: new TextEncoder().encode("font"),
        mime: "font/woff2",
        ext: "woff2",
      }),
    });
    expect(text(bundle.files.get(`project/assets/${hash}.woff2`))).toBe("font");
  });

  it("막힌 점검이 있으면 만들지 않는다", async () => {
    await expect(
      build({
        checks: {
          blocked: [{ id: "credential", items: [{ label: "x" }] }],
          notices: [],
        },
      }),
    ).rejects.toThrow("BUNDLE_BLOCKED");
  });
});

describe("진입 문서", () => {
  const html = bundleEntryHtml(ENTRY_HTML, {
    title: `A & B <$&> "x"`,
    site: {
      lang: "ko",
      description: `"d" <script>`,
      favicon: {
        light: `asset:sha256-${"a".repeat(64)}`,
        dark: `asset:sha256-${"b".repeat(64)}`,
      },
    },
    assetPath: (hash) => `project/assets/${hash.slice(0, 2)}.svg`,
  });
  const page = new DOMParser().parseFromString(html, "text/html");

  it("묶음 표시가 inline script 보다 앞에 있다", () => {
    expect(html.indexOf("composition-bundle")).toBeLessThan(
      html.indexOf("<script>"),
    );
  });
  it("제목 · 언어 · 설명 · favicon 이 글자 그대로다", () => {
    expect(page.title).toBe(`A & B <$&> "x"`);
    expect(page.documentElement.lang).toBe("ko");
    expect(
      page.querySelector('meta[name="description"]')?.getAttribute("content"),
    ).toBe(`"d" <script>`);
    expect(
      [...page.querySelectorAll('link[rel="icon"]')].map((link) => [
        link.getAttribute("href"),
        link.getAttribute("media"),
      ]),
    ).toEqual([
      ["project/assets/aa.svg", "(prefers-color-scheme: light)"],
      ["project/assets/bb.svg", "(prefers-color-scheme: dark)"],
    ]);
  });
  it("favicon 이 없으면 브라우저가 /favicon.ico 를 묻지 않게 한다", () => {
    expect(
      bundleEntryHtml(ENTRY_HTML, { title: "t", assetPath: () => undefined }),
    ).toContain('<link rel="icon" href="data:,">');
  });
  it("자리를 찾지 못하면 실패한다", () => {
    expect(() =>
      bundleEntryHtml("<html></html>", { title: "t", assetPath: () => "" }),
    ).toThrow("BUNDLE_ENTRY");
  });
});

describe("기록 읽기", () => {
  it.each([
    "../x",
    "/x",
    "a/../b",
    "a//b",
    "a/",
    "",
    "config.json",
    "bundle.json",
    "a\\b",
    ".",
  ])("묶음 밖을 가리킬 수 있는 경로는 기록이 아니다 — %j", async (path) => {
    const { record } = await build();
    const bad = { ...record, files: [{ ...record.files[0]!, path }] };
    expect(parseBundleRecord(encodeJson(bad))).toBeNull();
    expect(
      parseBundleRecord(encodeJson({ ...record, pending: bad.files })),
    ).toBeNull();
  });
});

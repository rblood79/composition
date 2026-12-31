/** ADR-356 결정 3 — the runtime's files come from the build's list, and each is the one listed. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readBundleRuntime } from "../bundleRuntime";
import { hashOf } from "./deliveryFixture";

const ENTRY = new URL("https://builder.test/composition/publish/");
const FILES = {
  "index.html": "html",
  "assets/a-1.js": "a",
  "licenses/N.txt": "notice",
};
afterEach(() => vi.unstubAllGlobals());

async function serve(
  answer: (path: string) => Promise<string | null> | string | null,
) {
  const asked: [string, RequestCache | undefined][] = [];
  const list = {
    formatVersion: 1,
    buildId: "b",
    files: await Promise.all(
      Object.entries(FILES).map(async ([path, text]) => ({
        path,
        bytes: text.length,
        sha256: await hashOf(text),
      })),
    ),
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const path = url.slice(ENTRY.href.length);
    asked.push([path, init?.cache]);
    if (path === "runtime.json") return new Response(JSON.stringify(list));
    const text = await answer(path);
    return new Response(text, { status: text === null ? 404 : 200 });
  });
  return asked;
}
const own = (path: string) => FILES[path as keyof typeof FILES];

describe("런타임 받기", () => {
  it("이름이 고정된 파일은 캐시 없이 받는다", async () => {
    const asked = await serve(own);
    const { files } = await readBundleRuntime(ENTRY);
    expect([...files.keys()]).toEqual(Object.keys(FILES));
    expect(Object.fromEntries(asked)).toEqual({
      "runtime.json": "no-store",
      "index.html": "no-store",
      "licenses/N.txt": "no-store",
      "assets/a-1.js": "default",
    });
  });

  it("목록과 다른 파일이 있으면 멈추고, 그 뒤에는 진행을 알리지 않는다", async () => {
    let release = () => {};
    const slow = new Promise<void>((done) => (release = done));
    await serve(async (path) => {
      if (path === "assets/a-1.js") return "another build";
      await slow;
      return own(path);
    });
    const progress = vi.fn();
    await expect(readBundleRuntime(ENTRY, progress)).rejects.toMatchObject({
      problem: "changed",
      path: "assets/a-1.js",
    });
    release();
    await new Promise((done) => setTimeout(done, 20));
    expect(progress).not.toHaveBeenCalled();
  });

  it("목록이 없는 Builder (개발 서버의 HTML 응답)", async () => {
    vi.stubGlobal("fetch", async () => new Response("<!doctype html>"));
    await expect(readBundleRuntime(ENTRY)).rejects.toMatchObject({
      problem: "absent",
    });
  });
});

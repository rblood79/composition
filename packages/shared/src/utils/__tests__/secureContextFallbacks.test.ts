/**
 * ADR-356 결정 19 · R23 — a page at a plain HTTP address has no `crypto.subtle` and no `crypto.randomUUID`.
 * The digest and the id come out the same way without them, and nothing in the runtime packages calls the
 * two directly.
 */
import { createHash, webcrypto } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sha256Hex, sha256InScript } from "../sha256";
import { newUuid } from "../uuid";

afterEach(() => vi.unstubAllGlobals());
const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");

describe("sha256", () => {
  // (FIPS 180-4 · NIST CAVP)
  it.each([
    ["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
    ["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
    [
      "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    ],
  ])("알려진 값: %j", (text, digest) => {
    expect(hex(sha256InScript(new TextEncoder().encode(text)))).toBe(digest);
  });

  it("길이 0 ~ 200 과 잘라 낸 view 에서 crypto 의 값과 같다", () => {
    const source = Uint8Array.from({ length: 300 }, (_, i) => (i * 37) & 255);
    for (let length = 0; length <= 200; length += 1) {
      const view = source.subarray(7, 7 + length);
      expect(hex(sha256InScript(view)), String(length)).toBe(
        createHash("sha256").update(view).digest("hex"),
      );
    }
  });

  it("subtle 이 있으면 그것을, 없으면 스크립트를 쓰고 값이 같다", async () => {
    const bytes = new TextEncoder().encode("가나다 — HTTP".repeat(1000));
    const digest = vi.fn(webcrypto.subtle.digest.bind(webcrypto.subtle));
    vi.stubGlobal("crypto", { subtle: { digest } });
    const native = await sha256Hex(bytes);
    expect(digest).toHaveBeenCalledOnce();
    vi.stubGlobal("crypto", {});
    expect(await sha256Hex(bytes)).toBe(native);
    expect(await sha256Hex(bytes.slice().buffer)).toBe(native);
  });
});

describe("newUuid", () => {
  it("randomUUID 가 없어도 v4 UUID 이고 겹치지 않는다", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
    });
    const ids = Array.from({ length: 1000 }, newUuid);
    for (const id of ids)
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    expect(new Set(ids).size).toBe(ids.length);
  });
});

it("런타임 패키지는 두 기능을 직접 부르지 않는다", () => {
  const repo = resolve(import.meta.dirname, "../../../../..");
  // (the two modules, and the upload engine's own guarded uses: a checksum it leaves out, a fingerprint
  //  with its own fallback)
  const allowed = [
    "packages/shared/src/utils/sha256.ts",
    "packages/shared/src/utils/uuid.ts",
    "packages/upload-engine/src/adapters/tus.ts",
    "packages/upload-engine/src/core/fingerprint.ts",
  ];
  const direct: string[] = [];
  for (const folder of [
    "packages/shared/src",
    "packages/rendering/src",
    "packages/upload-engine/src",
    "apps/publish/src",
  ])
    for (const entry of readdirSync(join(repo, folder), { recursive: true })) {
      const file = `${folder}/${String(entry).replaceAll("\\", "/")}`;
      if (!/\.tsx?$/.test(file) || /__tests__|\.test\./.test(file)) continue;
      const code = readFileSync(join(repo, file), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      if (/\brandomUUID\b|\bcrypto\??\.subtle\b/.test(code)) direct.push(file);
    }
  expect(direct.sort()).toEqual(allowed);
});

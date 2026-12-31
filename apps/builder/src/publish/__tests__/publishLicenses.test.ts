/** ADR-356 HC8 — the open source texts that go with the Publish runtime come from the packages in its chunks. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  packageFolderOf,
  thirdPartyNotices,
} from "../../../vite.publishLicenses";

let root: string;
beforeEach(() => void (root = mkdtempSync(join(tmpdir(), "licenses-"))));
afterEach(() => rmSync(root, { recursive: true }));
const pack = (name: string, files: Record<string, string>) => {
  const folder = join(root, name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, "package.json"),
    JSON.stringify({ name, version: "1.0.0", license: "MIT" }),
  );
  for (const [file, text] of Object.entries(files))
    writeFileSync(join(folder, file), text);
  return folder;
};

it("모듈이 든 패키지의 폴더", () => {
  const pnpm = "/r/node_modules/.pnpm/a@1/node_modules/";
  expect(packageFolderOf(`${pnpm}a/dist/x.js`)).toBe(`${pnpm}a`);
  expect(packageFolderOf(`\0${pnpm}@s/b/x.js?commonjs`)).toBe(`${pnpm}@s/b`);
  expect(packageFolderOf("/r/packages/shared/src/x.ts")).toBeUndefined();
});

it("패키지마다 원문을 한 번 싣고, 원문이 없는 패키지가 있으면 멈춘다", () => {
  const b = pack("b", { "LICENSE.md": "text b", NOTICE: "notice b" });
  const a = pack("a", { LICENCE: "text a" });
  const text = thirdPartyNotices([b, a, b]);
  expect(text.match(/^b 1\.0\.0 \(MIT\)$/gm)).toHaveLength(1);
  expect(text.indexOf("text a")).toBeLessThan(text.indexOf("text b"));
  expect(text).toContain("notice b");
  expect(() => thirdPartyNotices([pack("c", { "README.md": "" })])).toThrow(
    "c@1.0.0",
  );
});

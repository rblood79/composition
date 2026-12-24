/**
 * Publish 가 처음부터 싣는 아이콘 (기본 묶음) 의 이름 — 소스에 literal 로 적힌 아이콘 이름 전부.
 *
 * Publish 는 전체 아이콘 (gzip 98 kB) 을 싣지 않는다 (`src/icons/iconRegistry.ts`). 문서가 고른
 * 아이콘은 프로젝트 파일이 싣고 오고, 원본 template · rule · runtime 코드가 고정으로 그리는
 * 아이콘은 여기서 고른다: Publish 가 닿는 소스의 문자열 literal 중 아이콘 이름인 것.
 *
 * 손으로 관리하는 목록이 아니다 — 아이콘이 아닌 값 (`"text"` · `"table"`) 도 이름이 같으면 실린다
 * (개당 ~180 B). 빠뜨리면 그 화면이 전체를 내려받으므로 넘치는 쪽으로 둔다. 조립한 이름
 * (`` `chevron-${dir}` ``) 은 잡지 못한다 — 그 이름은 처음 그릴 때 전체를 부른다 (그려지긴 한다).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../..");

/** Publish 문서가 import 할 수 있는 소스. Builder 전용 (`apps/builder`) 은 전체를 갖는다. */
export const CORE_ICON_SCAN_ROOTS = [
  "packages/shared/src",
  "packages/rendering/src",
  "apps/publish/src",
];
/** 아이콘 데이터 자신 — 여기의 이름은 「쓰인 이름」 이 아니다. */
const SKIP_DIRS = new Set(["__tests__", "node_modules", "dist"]);
const SKIP_PATHS = [join("packages", "rendering", "src", "icons")];
const SOURCE = /\.(ts|tsx)$/;
const NOT_SOURCE = /\.(test|stories|d)\.tsx?$/;
const LITERAL = /(["'`])([a-z][a-z0-9-]*)\1/g;

function sourceFiles(dir, out) {
  for (const entry of readdirSync(join(REPO, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !SKIP_PATHS.includes(path))
        sourceFiles(path, out);
    } else if (SOURCE.test(entry.name) && !NOT_SOURCE.test(entry.name)) {
      out.push(path);
    }
  }
  return out;
}

/** @param {(name: string) => boolean} isIconName Lucide 이름 · alias 인가 */
export function scanCoreIconNames(isIconName) {
  const names = new Set();
  for (const root of CORE_ICON_SCAN_ROOTS) {
    for (const file of sourceFiles(root, [])) {
      const text = readFileSync(join(REPO, file), "utf8");
      for (const match of text.matchAll(LITERAL))
        if (isIconName(match[2])) names.add(match[2]);
    }
  }
  return [...names].sort();
}

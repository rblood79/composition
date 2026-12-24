/**
 * 프로젝트 파일이 싣는 아이콘 (`ProjectContentV2.icons` — Publish 로 보내는 파일만).
 *
 * Publish 는 아이콘 전체 (2,020 개 · gzip 98 kB) 를 싣지 않는다 (`@composition/rendering`
 * `icons/iconRegistry.ts`). 문서가 고른 아이콘의 path 데이터는 Builder 가 파일에 넣어 보내고
 * (`catalogProjectIcons`), Publish 는 그것을 설치한 뒤 그린다 (`readCatalogProjectIcons`). 싣지
 * 않은 파일 · 실행 중에 생긴 이름 (API 가 준 값) 은 Publish 가 전체를 그때 불러와 그린다 — 싣는
 * 것은 첫 화면을 빠르게 할 뿐 정합의 조건이 아니다.
 */
import { installedIconData, type LucideIconData } from "@composition/rendering";

export interface CatalogProjectIcons {
  readonly version: 1;
  /** 적힌 이름 (alias 포함) → path 데이터. Publish 는 alias 표 없이 이 이름으로 찾는다. */
  readonly lucide: Record<string, LucideIconData>;
}

/** Lucide 이름의 꼴 (`iconRegistry.ts` 와 같다). */
const ICON_NAME = /^[a-z][a-z0-9-]*$/;

/**
 * 내용에 적힌 아이콘 — 어느 prop · 어느 entry 에 적혔는지 묻지 않고 문자열 값 전부를 본다 (노드 prop ·
 * instance override · 데이터 행 · 변수 시작값). 아이콘이 아닌 값도 이름이 같으면 실린다 (개당
 * ~180 B) — 빠뜨리는 쪽보다 낫다. 전체가 설치된 문맥 (Builder) 에서 부른다.
 */
export function catalogProjectIcons(
  content: unknown,
): CatalogProjectIcons | undefined {
  const lucide: Record<string, LucideIconData> = {};
  const visit = (value: unknown): void => {
    if (typeof value === "string") {
      if (value in lucide || !ICON_NAME.test(value)) return;
      const data = installedIconData(value);
      if (data) lucide[value] = data;
    } else if (Array.isArray(value)) {
      for (const item of value) visit(item);
    } else if (value && typeof value === "object") {
      for (const item of Object.values(value)) visit(item);
    }
  };
  visit(content);
  const names = Object.keys(lucide).sort();
  if (names.length === 0) return undefined;
  return {
    version: 1,
    lucide: Object.fromEntries(names.map((name) => [name, lucide[name]])),
  };
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isIconData(value: unknown): value is LucideIconData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  if (
    !Array.isArray(data.paths) ||
    data.paths.some((path) => typeof path !== "string")
  )
    return false;
  if (
    data.circles !== undefined &&
    (!Array.isArray(data.circles) ||
      data.circles.some(
        (circle) =>
          !circle ||
          !isNumber(circle.cx) ||
          !isNumber(circle.cy) ||
          !isNumber(circle.r),
      ))
  )
    return false;
  return (
    (data.viewBoxSize === undefined || isNumber(data.viewBoxSize)) &&
    (data.filled === undefined || typeof data.filled === "boolean")
  );
}

/**
 * 파일이 싣고 온 아이콘 표. 없으면 빈 표 (Publish 가 필요할 때 전체를 부른다), 형식이 다르면
 * `INVALID_PROJECT_DATA:icons` — 파일의 다른 부분 (`fontRegistry`) 과 같이 통째로 거절한다.
 */
export function readCatalogProjectIcons(
  value: unknown,
): Record<string, LucideIconData> {
  if (value === undefined) return {};
  const icons = value as { version?: unknown; lucide?: unknown } | null;
  const lucide = icons?.lucide;
  if (
    !icons ||
    typeof icons !== "object" ||
    icons.version !== 1 ||
    !lucide ||
    typeof lucide !== "object" ||
    Array.isArray(lucide) ||
    Object.entries(lucide).some(
      ([name, data]) => !ICON_NAME.test(name) || !isIconData(data),
    )
  )
    throw new Error("INVALID_PROJECT_DATA:icons");
  return lucide as Record<string, LucideIconData>;
}

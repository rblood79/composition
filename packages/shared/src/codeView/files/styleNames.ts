// styles.ts 와 overrides.ts 가 같이 쓰는 이름 변환 — styles.ts 에 두면 두 파일이 서로를 import 한다.
import type {
  DefinitionEntry,
  CatalogReader,
} from "../../catalog/document/types";
import { definitionTypeName } from "../../catalog/commands/context";

export type Reader = Pick<CatalogReader, "projectId" | "getEntry" | "library">;

/** kebab-case of a display name (`Hero Title` → `hero-title`); empty → the fallback. */
export function codeViewKebab(raw: string, fallback: string): string {
  const kebab = raw
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  const safe = kebab || fallback;
  return /^[0-9]/.test(safe) ? `n-${safe}` : safe;
}

/** A node's definition type name (`Button` · `frame`). */

/** A node's type for its class: a user component's name (an instance), else its definition type. */
export function codeViewTypeName(reader: Reader, definitionId: string): string {
  const own = definitionId.startsWith("lib:")
    ? undefined
    : (reader.getEntry(definitionId) as DefinitionEntry | undefined);
  if (
    own?.kind === "definition" &&
    own.templateRootId &&
    own.usage !== "layout"
  )
    return own.name;
  try {
    return definitionTypeName(reader as never, definitionId as never);
  } catch {
    return "node";
  }
}

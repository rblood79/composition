import type { EntryId, EntryKind } from "./types";
import { newUuid } from "../../utils/uuid";

/** 기존 ID는 유지하고 새 entry의 난수 128bit만 URL-safe 22자로 표현한다. */
export function newCatalogEntryId<K extends EntryKind>(kind: K): EntryId<K> {
  // 프로젝트 주소의 UUID 형식은 유지한다.
  if (kind === "project") return `project:project:${newUuid()}` as EntryId<K>;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const encoded = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  // 마지막 글자는 끝 2bit인 A/Q/g/w다. 앞으로 옮기면 기존 첫 글자 alnum 문법도 지킨다.
  const suffix = encoded.slice(-1) + encoded.slice(0, -1);
  return `project:${kind}:${suffix}` as EntryId<K>;
}

import { createElement } from "react";
import { useCatalogLocalized } from "./localizedStrings";
import type { CatalogTreeIssue } from "./tableRowSlices";

const TREE_ISSUES = {
  en: {
    mismatch: "Server response does not match the hierarchy",
    capped: "Too many children to display",
    failed: "Loading children failed. Expand to retry.",
  },
  ko: {
    mismatch: "서버 응답이 계층과 맞지 않음",
    capped: "자식 행 수가 표시 한도를 초과했습니다.",
    failed: "자식 조회 실패. 다시 펼쳐 재시도하세요.",
  },
} satisfies Record<string, Record<CatalogTreeIssue, string>>;

export function TreeIssue({ issue }: { issue: unknown }) {
  const labels = useCatalogLocalized(TREE_ISSUES);
  const text =
    typeof issue === "string"
      ? (labels as Record<string, string | undefined>)[issue]
      : undefined;
  return text ? createElement("span", { role: "status" }, ` · ${text}`) : null;
}

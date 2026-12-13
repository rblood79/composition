import type { FieldOptionTone } from "../catalog/document/types";

/**
 * ADR-341 Decision 4 — the closed word table that **suggests** a choice's grade when one is made
 * (added by hand · 「값에서 만들기」 · a schema import). Only a suggestion the editor shows: the
 * author confirms what is stored — a code name can mislead (GS1 CBV `reserved` assigns an
 * identifier, it does not reserve stock). Frappe `guess_style` (MIT) is the model: a whole word of
 * the label or value, case ignored.
 */
const WORDS: Readonly<Record<FieldOptionTone, readonly string[]>> = {
  positive: [
    "approved",
    "complete",
    "completed",
    "done",
    "paid",
    "active",
    "available",
    "ok",
    "pass",
    "passed",
    "serviceable",
    "승인",
    "완료",
    "정상",
    "사용 가능",
    "가용",
    "합격",
    "운용",
  ],
  notice: [
    "pending",
    "waiting",
    "hold",
    "on hold",
    "draft",
    "review",
    "in review",
    "warning",
    "보류",
    "대기",
    "검토",
    "검토 중",
    "주의",
    "임시",
    "점검",
  ],
  negative: [
    "failed",
    "fail",
    "rejected",
    "error",
    "cancelled",
    "canceled",
    "unserviceable",
    "blocked",
    "반려",
    "실패",
    "불량",
    "불합격",
    "오류",
    "취소",
    "사용 불가",
    "고장",
  ],
  informative: [
    "in progress",
    "progress",
    "processing",
    "open",
    "new",
    "진행",
    "진행 중",
    "처리 중",
    "신규",
    "접수",
  ],
  neutral: [
    "closed",
    "inactive",
    "archived",
    "unknown",
    "종료",
    "보관",
    "미정",
  ],
};

const LOOKUP = new Map<string, FieldOptionTone>();
for (const [tone, words] of Object.entries(WORDS) as [
  FieldOptionTone,
  readonly string[],
][])
  for (const word of words) LOOKUP.set(word, tone);

/** A suggested grade for a choice (its label, then its value), or `undefined`. Never stored by itself. */
export function suggestOptionTone(option: {
  value: string | number;
  label?: string;
}): FieldOptionTone | undefined {
  for (const text of [option.label, String(option.value)]) {
    if (!text) continue;
    const found = LOOKUP.get(text.trim().toLowerCase().replace(/[_-]+/g, " "));
    if (found) return found;
  }
  return undefined;
}

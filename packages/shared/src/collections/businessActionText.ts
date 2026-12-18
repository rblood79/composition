/**
 * Shared business action — the words a viewer reads (a refusal, a cancel) by the site's language
 * (`ProjectEntry.site.lang` — en · ko, English otherwise). Same shape as `collectionSaveText.ts`.
 * A refusal text the author wrote (`BusinessAction.refusal`) is shown as written.
 */

interface BusinessActionWords {
  requiredMissing: (fields: string) => string;
  stateNotAllowed: string;
  otherRowsBlocked: string;
  cancelled: string;
  needRows: string;
  noRunPath: string;
  noReloadPath: string;
}

const WORDS: Readonly<Record<string, BusinessActionWords>> = {
  en: {
    requiredMissing: (fields) => `Required input is missing: ${fields}`,
    stateNotAllowed: "This cannot be run in the current state",
    otherRowsBlocked: "Check the run conditions of the other items",
    cancelled: "Cancelled",
    needRows: "A row to run on is needed",
    noRunPath: "No way to run the business action or its API",
    noReloadPath: "No way to read the list again",
  },
  ko: {
    requiredMissing: (fields) => `필수 입력 없음: ${fields}`,
    stateNotAllowed: "현재 상태에서는 실행할 수 없습니다",
    otherRowsBlocked: "다른 항목의 실행 조건을 확인하세요",
    cancelled: "실행 취소",
    needRows: "실행할 행이 필요합니다",
    noRunPath: "업무 동작 또는 API 실행 경로 없음",
    noReloadPath: "새로 읽기 실행 경로 없음",
  },
};

export function businessActionWords(language: string): BusinessActionWords {
  return WORDS[language.split("-")[0] ?? "en"] ?? WORDS.en!;
}

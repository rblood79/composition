/** ADR-352 Phase 4 (G4c) — 데이터 파일을 그리지 못한 까닭. DOM 과 Canvas · 패널이 같은 말을 쓴다. */
import type { ChartLargeRefusal } from "@composition/rendering";
import type { ChartFileRefusal } from "./fileRows";

export type ChartFileText =
  ChartFileRefusal | ChartLargeRefusal | "pending" | "skipped" | "retry";

const EN: Record<ChartFileText, string> = {
  pending: "Loading data file…",
  missing: "The data file is missing. Connect it again.",
  network: "The data file could not be loaded.",
  retry: "Retry",
  bytes: "The data file is larger than 16 MB.",
  json: "The data file is not JSON.",
  shape: "The data file is not a list of flat rows.",
  value: "The data file has a value this chart cannot read.",
  rows: "The data file has more than 200,000 rows.",
  columns: "The data file has more than 32 columns.",
  empty: "The data file has no rows.",
  type: "A data file draws line and scatter charts.",
  axis: "The horizontal field has no readable times or numbers.",
  skipped: "Some rows have no readable position or value and are left out.",
};
export const CHART_FILE_TEXT: Record<
  "en-US" | "ko-KR",
  Record<ChartFileText, string>
> = {
  "en-US": EN,
  "ko-KR": {
    pending: "데이터 파일을 읽는 중…",
    missing: "데이터 파일이 없습니다. 다시 연결해 주세요.",
    network: "데이터 파일을 받지 못했습니다.",
    retry: "다시 시도",
    bytes: "데이터 파일이 16 MB보다 큽니다.",
    json: "데이터 파일이 JSON이 아닙니다.",
    shape: "데이터 파일이 평면 행의 목록이 아닙니다.",
    value: "데이터 파일에 이 차트가 읽을 수 없는 값이 있습니다.",
    rows: "데이터 파일의 행이 200,000개를 넘습니다.",
    columns: "데이터 파일의 열이 32개를 넘습니다.",
    empty: "데이터 파일에 행이 없습니다.",
    type: "데이터 파일은 선 차트와 산점도로 그립니다.",
    axis: "가로 필드에서 시각이나 숫자를 읽을 수 없습니다.",
    skipped: "자리나 값을 읽을 수 없는 행은 뺐습니다.",
  },
};

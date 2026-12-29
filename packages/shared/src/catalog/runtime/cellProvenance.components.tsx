import { Button } from "react-aria-components/Button";
import { OverlayTriggerPress } from "../../components/OverlayTriggerPress";
import { Dialog, DialogTrigger } from "react-aria-components/Dialog";
import { Popover } from "react-aria-components/Popover";
import { useLocale } from "react-aria";
import type { CellProvenance } from "../../collections/cellProvenance";

/** Runtime-only explanation; business audit history remains the server's responsibility. */
export function CellProvenanceExplanation({
  value,
}: {
  value: CellProvenance;
}) {
  const ko = useLocale().locale.startsWith("ko");
  const reasons: Record<string, [string, string]> = {
    mixedUnits: ["서로 다른 단위", "Mixed units"],
    unknownUnits: ["단위 미확인", "Unknown units"],
    forbidden: ["집계가 허용되지 않은 필드", "Aggregation is disabled"],
    ambiguous: ["같은 키의 대상이 여럿", "Ambiguous target key"],
    "invalid-as-of": ["조회 기준일 미확인", "As-of date unavailable"],
    "child-partial": ["일부 데이터만 수신", "Partial data"],
    "child-missing": ["대상 데이터 미수신", "Target data unavailable"],
    unreadable: ["값을 읽을 수 없음", "Unreadable value"],
    unit: ["비교 단위 불일치", "Incompatible units"],
    definition: ["정의 확인 필요", "Definition needs attention"],
  };
  const operations: Record<string, [string, string]> = {
    sum: ["합계", "Sum"],
    count: ["개수", "Count"],
    mean: ["평균", "Average"],
    median: ["중앙값", "Median"],
    min: ["최소", "Minimum"],
    max: ["최대", "Maximum"],
    first: ["첫 값", "First"],
    last: ["마지막 값", "Last"],
    uniqueCount: ["고유 수", "Distinct count"],
    "limit.level": ["한계 등급", "Limit grade"],
    "limit.remaining": ["잔여", "Remaining"],
    "limit.ratio": ["사용률", "Usage ratio"],
  };
  const title = ko ? "계산 근거" : "Calculation details";
  return (
    <DialogTrigger>
      <OverlayTriggerPress>
        <Button className="react-aria-Button" aria-label={title}>
          {title}
        </Button>
      </OverlayTriggerPress>
      <Popover className="react-aria-Popover">
        <Dialog className="react-aria-Dialog" aria-label={title}>
          <p>
            {value.source === "server"
              ? ko
                ? "서버 제공값"
                : "Server value"
              : ko
                ? "로컬 계산값"
                : "Local calculation"}{" "}
            ·{" "}
            {operations[value.operation]?.[ko ? 0 : 1] ??
              (ko ? "계산값" : "Calculated value")}
          </p>
          {(value.collectionId || value.field) && (
            <p>
              {ko ? "계산 대상" : "Source"}:{" "}
              {[value.collectionId, value.field].filter(Boolean).join(" · ")}
            </p>
          )}
          {value.included !== undefined && (
            <p>
              {ko ? "포함" : "Included"} {value.included} ·{" "}
              {ko ? "제외" : "Excluded"} {value.excluded ?? 0}
            </p>
          )}
          {value.unit && (
            <p>
              {ko ? "단위" : "Unit"}: {value.unit}
            </p>
          )}
          {value.asOf && (
            <p>
              {ko ? "조회 기준일" : "As of"}: {value.asOf}
            </p>
          )}
          {value.period && (
            <p>
              {value.period} ·{" "}
              {value.at !== undefined ? new Date(value.at).toISOString() : "—"}{" "}
              · {value.timeZone}
            </p>
          )}
          <p>
            {value.completeness === "complete"
              ? ko
                ? "조회 완료"
                : "Complete query"
              : ko
                ? "계산 범위 미확인"
                : "Calculation scope unknown"}
          </p>
          {value.reason && (
            <p>
              {reasons[value.reason]?.[ko ? 0 : 1] ??
                (ko
                  ? "계산 조건을 확인하세요"
                  : "Check calculation conditions")}
            </p>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

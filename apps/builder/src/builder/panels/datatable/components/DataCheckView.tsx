/**
 * DataCheckView — 「데이터 점검」 (사용자 결정 2026-12-19, 시안 1 — W3C SHACL validation report 의 모양):
 * 프로젝트의 모든 표를 한 화면에서 점검한다. 한 줄 = 객체 (표 · 필드) · 문제 값 · 사유 · 영향 · 고칠 자리,
 * 위반 · 미확인으로 나누고 정상은 개수만 둔다. 미확인은 틀렸다는 뜻이 아니라 받은 데이터가 모자라 맞다고
 * 확정하지 못했다는 뜻이다. 줄의 버튼은 그 표의 칸 (행) 이나 열 편집기로 간다.
 *
 * 계산은 `useDataCheck` 한 곳 (표 목록 배지와 같은 결과) — 이 컴포넌트는 줄을 그리기만 한다.
 */
import { useState } from "react";
import { Button } from "react-aria-components/Button";
import { ToggleButton } from "react-aria-components/ToggleButton";
import { EmptyState } from "../../../components/feedback/EmptyState";
import { Section } from "../../../components/panel/Section";
import { useDataStore } from "../../../stores/data";
import type { DataCheckState } from "../hooks/useDataCheck";
import { useDataTableEditorStore } from "../stores/dataTableEditorStore";
import { useDataTableI18n } from "../useDataTableI18n";
import { RELATION_CHECK_CODES, type DataCheckItem } from "../utils/dataCheck";
import { endpointFillingTable } from "../utils/runtimeReadBasis";
import { ShieldCheck } from "lucide-react";
import "./DataCheckView.css";

type Filter = "violation" | "unknown";

export function DataCheckView({ check }: { check: DataCheckState }) {
  const { t } = useDataTableI18n();
  const collections = useDataStore((state) => state.collections);
  const apiEndpoints = useDataStore((state) => state.apiEndpoints);
  const runtimeReads = useDataStore((state) => state.runtimeReads);
  const readAllEndpoint = useDataStore((state) => state.readAllEndpoint);
  const openTableEditor = useDataTableEditorStore(
    (state) => state.openTableEditor,
  );
  const [chosen, setChosen] = useState<Filter | null>(null);
  if (check.status !== "ready") {
    return (
      <Section
        id="datatable-checks"
        title={t("checksTitle")}
        collapsible={false}
      >
        <p className="datatable-check-note" role="status">
          {t(
            check.status === "failed"
              ? "dataCheck.failed"
              : "dataCheck.scanning",
          )}
        </p>
      </Section>
    );
  }
  const { result } = check;
  const filter: Filter =
    chosen ??
    (result.violation > 0 || result.unknown === 0 ? "violation" : "unknown");
  const lines = result.items.filter((item) => item.status === filter);
  const hidden = result[filter] - lines.length;
  const nameOf = (id: string) => collections.get(id)?.name ?? id;
  const fieldNameOf = (item: DataCheckItem) => {
    const field = collections
      .get(item.collectionId)
      ?.schema.find((f) => (f.id ?? f.key) === item.fieldId);
    if (!field) return undefined;
    // (ADR-351 Decision 2 — a hierarchy's line says which kind it is.)
    const kind = field.reference?.hierarchy?.kind;
    return `${field.label ?? field.key}${kind ? ` (${t(`hierarchy.kind.${kind}`)})` : ""}`;
  };
  const reasonOf = (item: DataCheckItem) =>
    t(
      RELATION_CHECK_CODES.has(item.code)
        ? `relation.code.${item.code}`
        : `dataCheck.code.${item.code}`,
    );
  const valueOf = (item: DataCheckItem) =>
    item.value === undefined
      ? undefined
      : item.value === ""
        ? t("dataCheck.empty")
        : item.count && item.count > 1
          ? `${item.value} ×${item.count}`
          : item.value;

  // (ADR-350 Decision 7 — an API table's unknown lines can be resolved by reading every page.)
  const readable = (collectionId: string) => {
    const table = collections.get(collectionId);
    return (
      !!table &&
      !table.useMockData &&
      endpointFillingTable(apiEndpoints.values(), table) !== undefined
    );
  };

  const total = result.violation + result.unknown;
  return (
    <Section
      id="datatable-checks"
      title={t("checksTitle")}
      badge={
        <span className="category-count">
          {t("dataCheck.counts", {
            violation: result.violation,
            unknown: result.unknown,
          })}
        </span>
      }
      collapsible={false}
    >
      <div
        className="datatable-check-summary"
        role="group"
        aria-label={t("dataCheck.filter")}
      >
        <ToggleButton
          className="control-button"
          isSelected={filter === "violation"}
          onChange={() => setChosen("violation")}
        >
          {t("dataCheck.violation", { count: result.violation })}
        </ToggleButton>
        <ToggleButton
          className="control-button"
          isSelected={filter === "unknown"}
          onChange={() => setChosen("unknown")}
        >
          {t("dataCheck.unknown", { count: result.unknown })}
        </ToggleButton>
        <span className="datatable-check-valid">
          {t("dataCheck.valid", { count: result.valid })}
        </span>
      </div>
      {total === 0 ? (
        <EmptyState
          icon={<ShieldCheck size={32} />}
          message={
            result.valid > 0
              ? t("dataCheck.allClear", { count: result.valid })
              : t("dataCheck.noRules")
          }
        />
      ) : lines.length === 0 ? (
        <p className="datatable-check-note">
          {t(
            filter === "violation"
              ? "dataCheck.noneViolation"
              : "dataCheck.noneUnknown",
          )}
        </p>
      ) : (
        <ul
          className="datatable-check-list"
          aria-label={t(`dataCheck.${filter}`, {
            count: lines.length,
          })}
        >
          {lines.map((item) => {
            const value = valueOf(item);
            const field = fieldNameOf(item);
            const { collectionId, ...place } = item.place;
            const read = runtimeReads.get(item.collectionId);
            const canRead =
              item.status === "unknown" && readable(item.collectionId);
            const stopped =
              canRead && !read?.reading ? read?.reason : undefined;
            const action =
              place.rowKey !== undefined || place.rowIndex !== undefined
                ? "dataCheck.openRow"
                : place.fieldId
                  ? "dataCheck.openField"
                  : "dataCheck.openTable";
            return (
              <li
                key={item.id}
                className="datatable-check-line"
                data-status={item.status}
                data-code={item.code}
              >
                <span className="datatable-check-dot" aria-hidden="true" />
                <div className="datatable-check-main">
                  <span className="datatable-check-object">
                    {nameOf(item.collectionId)}
                    {field ? ` · ${field}` : ""}
                  </span>
                  {value !== undefined && (
                    <code className="datatable-check-value">{value}</code>
                  )}
                  <span className="datatable-check-reason">
                    {reasonOf(item)}
                  </span>
                  <span className="datatable-check-impact">
                    {t("dataCheck.impactLabel")}{" "}
                    {t(`dataCheck.impact.${item.code}`)}
                  </span>
                  {stopped && (
                    <span className="datatable-check-read-stop" role="status">
                      {t(`dataCheck.readStop.${stopped}`)}
                    </span>
                  )}
                </div>
                <div className="datatable-check-actions">
                  {canRead && (
                    <Button
                      className="control-button"
                      isDisabled={read?.reading === true}
                      onPress={() => void readAllEndpoint(collectionId)}
                    >
                      {t(
                        read?.reading
                          ? "dataCheck.reading"
                          : "dataCheck.readAll",
                      )}
                    </Button>
                  )}
                  <Button
                    className="control-button"
                    onPress={() =>
                      openTableEditor(
                        collectionId,
                        action === "dataCheck.openTable" ? undefined : place,
                      )
                    }
                  >
                    {t(action)}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {hidden > 0 && (
        <p className="datatable-check-note">
          {t("dataCheck.more", { count: hidden })}
        </p>
      )}
      <p className="datatable-check-note">{t("dataCheck.hint")}</p>
    </Section>
  );
}

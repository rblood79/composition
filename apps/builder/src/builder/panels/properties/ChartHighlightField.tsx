import {
  CHART_HIGHLIGHT_MODES,
  chartHighlightCandidates,
  type ChartRow,
  type HighlightCandidates,
} from "@composition/rendering";
import { useState } from "react";
import type { Key } from "react-aria-components/Collection";
import { Header, ListBoxSection } from "react-aria-components/ListBox";

import { semanticLabelKeys, translateKey, useI18n } from "../../../i18n";
import {
  PanelMultiSelectValue,
  PanelSelect,
  PanelSelectItem,
} from "../../components/property/PanelSelect";
import { useControlPopoverMetrics } from "../../components/property/useControlPopoverMetrics";

/** 「기본」 (저장 값 없음 — 종류의 기본 강조) 의 key. 항목 이름 · 모드와 겹치지 않는다. */
export const CHART_HIGHLIGHT_DEFAULT_KEY = "\u0000default";
const MODES: ReadonlySet<string> = new Set(CHART_HIGHLIGHT_MODES);
const RANK_MODES: ReadonlySet<string> = new Set(["max", "min"]);

/**
 * 고른 key 목록 → 저장 값 (`prev` = 보이던 선택 — 저장 값이 비면 「기본」). 「기본」 을 고르면 비우고, 「없음」 은 혼자만, 강조를 하나만 쓰는 종류는 새로 고른 하나로
 * 바꾼다 (그 종류는 맞는 것 중 가장 앞 하나만 그린다 — 여럿을 고르게 하면 그리지 않는 선택이 남는다).
 */
export function nextChartHighlight(
  prev: readonly string[],
  next: readonly string[],
  single: boolean,
): string[] | undefined {
  const before = new Set(prev);
  const added = next.filter((key) => !before.has(key));
  if (added.includes(CHART_HIGHLIGHT_DEFAULT_KEY)) return undefined;
  if (added.includes("none")) return ["none"];
  if (single && added.length > 0) return [added[added.length - 1]];
  const kept = next.filter(
    (key) =>
      key !== CHART_HIGHLIGHT_DEFAULT_KEY &&
      (added.length === 0 || key !== "none"),
  );
  return kept.length > 0 ? kept : undefined;
}

/**
 * Chart 강조 (`highlight`) 칸 — 사용자 결정 2026-12-03 「모드 선택과 항목 고르기」. 규칙 (기본 · 없음 · 가장 큰 값 ·
 * 가장 작은 값 · 첫 · 마지막) 과 항목 이름을 한 목록에서 고른다. 항목은 그리는 경로가 맞춰 보는 이름
 * (`chartHighlightCandidates`) 이고, 저장 값에만 있는 이름도 목록에 남겨 그대로 보인다 (Code 보기 · 데이터가
 * 바뀐 경우).
 */
export function ChartHighlightField({
  value,
  getInput,
  onChange,
}: {
  value: unknown;
  /** Canvas 가 그리는 Chart 의 props · 행 — 항목 목록은 scene 을 한 번 계산하므로 목록을 열 때만 읽는다. */
  getInput: () => {
    props: Record<string, unknown>;
    rows: readonly ChartRow[];
  };
  onChange: (next: string[] | undefined) => void;
}) {
  const { t } = useI18n();
  const [candidates, setCandidates] = useState<HighlightCandidates | null>(
    null,
  );
  const { anchorRef, controlRef, popoverStyle } = useControlPopoverMetrics();
  const stored = Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string" && v !== "")
    : [];
  const single = candidates?.single ?? false;
  const ranked = candidates?.ranked ?? true;
  const names = [
    ...(candidates?.labels ?? []),
    ...stored.filter((key) => !MODES.has(key)),
  ].filter((name, i, all) => !MODES.has(name) && all.indexOf(name) === i);
  const modes = CHART_HIGHLIGHT_MODES.filter(
    (mode) => ranked || !RANK_MODES.has(mode) || stored.includes(mode),
  );
  const modeLabel: Record<(typeof CHART_HIGHLIGHT_MODES)[number], string> = {
    none: t("chart.highlightNone"),
    max: t("chart.highlightMax"),
    min: t("chart.highlightMin"),
    first: t("chart.highlightFirst"),
    last: t("chart.highlightLast"),
  };
  const label = translateKey(
    t,
    semanticLabelKeys.Highlight ?? "Highlight",
    "Highlight",
  );
  const selected = stored.length > 0 ? stored : [CHART_HIGHLIGHT_DEFAULT_KEY];
  return (
    <fieldset className="properties-aria" data-chart-highlight="">
      <legend className="fieldset-legend">{label}</legend>
      <div className="react-aria-control react-aria-Group" ref={anchorRef}>
        <PanelSelect
          aria-label={label}
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionKeysChange={(next: Key[]) =>
            onChange(nextChartHighlight(selected, next.map(String), single))
          }
          onOpenChange={(open) => {
            if (!open) return;
            const input = getInput();
            setCandidates(
              chartHighlightCandidates(input.props as never, input.rows),
            );
          }}
          selectRef={controlRef}
          popoverStyle={popoverStyle}
          trigger={<PanelMultiSelectValue />}
        >
          <ListBoxSection className="react-aria-ListBoxSection">
            <Header>{t("chart.highlightRules")}</Header>
            <PanelSelectItem
              id={CHART_HIGHLIGHT_DEFAULT_KEY}
              label={t("chart.highlightDefault")}
            />
            {modes.map((mode) => (
              <PanelSelectItem key={mode} id={mode} label={modeLabel[mode]} />
            ))}
          </ListBoxSection>
          {names.length > 0 && (
            <ListBoxSection className="react-aria-ListBoxSection">
              <Header>{t("chart.highlightItems")}</Header>
              {names.map((name) => (
                <PanelSelectItem key={name} id={name} label={name} />
              ))}
            </ListBoxSection>
          )}
        </PanelSelect>
      </div>
    </fieldset>
  );
}

export default ChartHighlightField;

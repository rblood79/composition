import { useI18n } from "@/i18n";

import {
  chartColorUsers,
  chartSeriesItemsAndNatural,
  chartSeriesNameOnly,
  chartSeriesRolePainted,
  defaultColorSlots,
  chartItemLookKeys,
  isChartCategoryIdentity,
  isChartShapeIdentity,
  isChartToneToken,
  layerColorClaims,
  releaseChartColor,
  seriesTokenIndex,
  usedColorTokens,
  type ChartProps,
  type ChartRow,
  type ChartSeriesConfig,
} from "@composition/rendering";

import type { ResolvedField } from "@composition/shared";

import { ArrowDown, ArrowUp } from "lucide-react";

import { Fragment, memo, useMemo } from "react";

import { PropertyInput } from "../../components/property/PropertyInput";

import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";

import { PropertySelect } from "../../components/property/PropertySelect";

import { ACTION_ICONS } from "../../config/actionIcons";

import "./ChartAuthoringControls.css";

import { readSeriesConfig } from "./chartPresentationPatch";

import { lastOrderChange, swap } from "./ChartSeriesControls.runtime";
import {
  ChartItemLookCells,
  isStyledItem,
  patchedItem,
} from "./ChartItemLookCells";
import { ChartSeriesConfigFooter } from "./ChartSeriesConfigFooter";
import type { ChartPaletteChoices } from "./useChartPaletteChoices";

/** 두 칸씩 한 줄 (인스펙터 격자). */
const pairs = <T,>(items: readonly T[]): T[][] =>
  items.flatMap((_, i) => (i % 2 === 0 ? [items.slice(i, i + 2)] : []));

/**
 * ADR-210 P2 — 시리즈 표시 설정 (이름 · 팔레트 토큰 · 순서 · 항목 초기화 · 휴면 설정).
 * shadcn `ChartConfig` (`{ [dataKey]: { label, color } }`) 에 대응하는 시리즈별 레코드 편집.
 *
 * 현재 보이는 시리즈는 **실제 집계 (`buildSeriesGrid`)** 에서 읽는다 — 저장 config 를
 * 나열하는 것이 아니라 화면의 시리즈 순서를 그대로 보여 준다 (설정 순서 → 미설정 출현
 * 순서). 모든 편집은 `seriesConfig` 배열 **전체 교체** 한 번이다 (§2.1).
 *
 * DOM 은 패널 표준 (ADR-163): 시리즈 한 행 = `.fieldset-row` 안의 이름 입력 + 색 Select +
 * 행 메뉴 (`.fieldset-actions`). 이름·색은 범례·툴팁 표시만 바꾼다 — 그 설명은 Series 섹션이
 * Content(데이터) 와 분리된 것으로 대신한다. 2열 행의 필드에는 아이콘을 두지 않는다 — legend
 * 가 이미 정체를 말하고, 아이콘 칸이 값 폭의 1/4 을 먹는다.
 */
export const ChartSeriesControls = memo(function ChartSeriesControls({
  elementId = "",
  fields,
  rows,
  paletteLength,
  choices,
  isRefInstance,
  onPatch,
}: {
  /** 로컬 상태 (휴면 펼침) 의 소유 요소 — 요소가 바뀌면 초기화 */
  elementId?: string;
  fields: ResolvedField[];
  rows: readonly ChartRow[];
  /** rule chart 채널의 팔레트 길이 — 토큰 후보 `--chart-series-1..N`. */
  paletteLength: number;
  /** 색 Select 의 선택지 · 견본. */
  choices: ChartPaletteChoices;
  /** ref 인스턴스이고 `seriesConfig` 가 아직 override 가 아닐 때 — 명시 고정 1회 (§2.2). */
  isRefInstance?: boolean;
  onPatch: (patch: Record<string, unknown>, force?: readonly string[]) => void;
}) {
  const { t } = useI18n();
  const props = Object.fromEntries(
    fields.map((field) => [field.key, field.currentValue]),
  ) as Record<string, unknown>;
  const configField = fields.find((field) => field.key === "seriesConfig");
  const config = readSeriesConfig(props.seriesConfig);
  const { grid, naturalOrder, defaultColor, nameOnly } = useMemo(() => {
    const palette = Math.max(1, paletteLength);
    const chartProps = props as unknown as ChartProps;
    // ADR-312 Phase 4 — 그림과 같은 색 항목 목록 (`chartSeriesItems` — 종류마다 원천 하나) 과 설정을 뺀
    //   **자연 순서** (출현 / valueFields — key 만 있는 항목을 저장할지의 기준) 를 한 번에.
    const { items, natural } = chartSeriesItemsAndNatural(
      chartProps,
      rows,
      palette,
    );
    return {
      grid: { series: items },
      naturalOrder: natural.map((series) => series.id),
      // 역할 칠 (accent · neutral) 이 기본인 종류는 팔레트 번호가 기본색이 아니다 — 「기본」 에 견본을 두지 않는다.
      defaultColor: chartSeriesRolePainted(chartProps)
        ? null
        : new Map(
            defaultColorSlots(
              natural.map((series) => series.seriesIndex),
              natural.map(
                (series) =>
                  seriesTokenIndex(
                    readSeriesConfig(chartProps.seriesConfig).find(
                      (entry) => entry.key === series.id,
                    )?.colorToken,
                    palette,
                  ) ?? undefined,
              ),
              palette,
              layerColorClaims(chartProps, palette),
            ).map((slot, i) => [natural[i]!.id, slot]),
          ),
      nameOnly: chartSeriesNameOnly(chartProps.chartType),
    };
    // props 는 매 렌더 새 객체 — 실제 의존은 fields/rows 다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, rows, paletteLength]);

  // 역할 칠이 기본인 종류는 색을 정한 시리즈만 팔레트를 쓴다.
  const users = chartColorUsers(
    props,
    defaultColor ? grid.series : grid.series.filter((series) => series.colored),
    paletteLength,
  );
  const visibleIds = new Set(grid.series.map((series) => series.id));
  const dormant = config.filter((entry) => !visibleIds.has(entry.key));
  const entryOf = (id: string): ChartSeriesConfig | undefined =>
    config.find((entry) => entry.key === id);

  /** 현재 표시 순서대로 config 를 다시 쓴다 — 보이는 시리즈는 전부 항목이 되고 휴면은 뒤에 남는다. */
  const write = (
    mutate: (entries: ChartSeriesConfig[]) => ChartSeriesConfig[],
    extra: Record<string, unknown> = {},
  ): void => {
    const visibleEntries = grid.series.map(
      (series) => entryOf(series.id) ?? { key: series.id },
    );
    const next = mutate(visibleEntries);
    // 저장은 **앞에서부터 마지막으로 뜻이 있는 항목까지** 다 쓴다 (key 만 있는 항목 포함).
    //   `applySeriesConfig` 가 설정된 항목을 배열 순서대로 앞에 두므로, 중간 항목을 빼면
    //   이름만 바꾼 시리즈가 맨 앞으로 이동한다 (P2 판독 HIGH). 뒤쪽 꼬리의 key-only 만 뺀다.
    const lastMeaningful = Math.max(
      lastOrderChange(next, naturalOrder),
      next.reduce(
        (last, entry, index) => (isStyledItem(entry) ? index + 1 : last),
        0,
      ),
    );
    const trimmed = [...next.slice(0, lastMeaningful), ...dormant];
    onPatch({ ...extra, seriesConfig: trimmed });
  };

  return (
    <>
      {grid.series.map((series, index) => {
        const entry = entryOf(series.id);
        const token =
          entry?.colorToken !== undefined &&
          (isChartToneToken(entry.colorToken) ||
            seriesTokenIndex(entry.colorToken, paletteLength) !== null)
            ? entry.colorToken
            : "";
        const name = series.label ?? (series.key || t("chart.series"));
        return (
          <Fragment key={series.id}>
            <div className="fieldset-row chart-series-row">
              <PropertyInput
                label={name}
                translateLabel={false}
                className="chart-series-name"
                value={entry?.label ?? ""}
                placeholder={series.key || t("chart.series")}
                onChange={(value) =>
                  write((entries) =>
                    entries.map((e, i) =>
                      i === index ? { ...e, label: value } : e,
                    ),
                  )
                }
              />
              {!nameOnly && (
                <PropertySelect
                  label={t("chart.seriesColor")}
                  className="chart-series-color"
                  value={token}
                  options={choices.options}
                  grid
                  gridSections={choices.gridSections}
                  disabledKeys={usedColorTokens(
                    users,
                    series.id,
                    paletteLength,
                  )}
                  translateOptions={false}
                  swatches={
                    choices.swatchesWithDefault[
                      defaultColor?.get(series.id) ?? -1
                    ] ?? choices.swatches
                  }
                  onChange={(value) => {
                    // 그 색을 정해 둔 다른 시리즈 · 레이어는 「기본」 으로 — 남는 색을 받는다.
                    const { seriesConfig: released, ...layers } =
                      releaseChartColor(
                        props,
                        value,
                        series.id,
                        visibleIds,
                        paletteLength,
                      );
                    write(
                      (entries) =>
                        entries.map((e, i) => {
                          if (i !== index)
                            return released?.find((r) => r.key === e.key) ?? e;
                          const { colorToken: _drop, ...rest } = e;
                          return value ? { ...rest, colorToken: value } : rest;
                        }),
                      layers,
                    );
                  }}
                />
              )}
              <div className="fieldset-actions actions-chart-series">
                <PropertyRowMenu
                  label={`${name} ${t("chart.rowActions")}`}
                  items={[
                    ...(nameOnly
                      ? []
                      : [
                          {
                            id: "up",
                            label: t("chart.moveUp"),
                            icon: ArrowUp,
                            isDisabled: index === 0,
                          },
                          {
                            id: "down",
                            label: t("chart.moveDown"),
                            icon: ArrowDown,
                            isDisabled: index === grid.series.length - 1,
                          },
                        ]),
                    {
                      id: "reset",
                      label: t("common.reset"),
                      icon: ACTION_ICONS.reset,
                      isDisabled: !entry,
                    },
                  ]}
                  onAction={(id) => {
                    if (id === "up")
                      write((entries) => swap(entries, index, index - 1));
                    else if (id === "down")
                      write((entries) => swap(entries, index, index + 1));
                    else if (id === "reset")
                      write((entries) =>
                        entries.map((e, i) =>
                          i === index ? { key: e.key } : e,
                        ),
                      );
                  }}
                />
              </div>
            </div>
            {pairs(
              chartItemLookKeys(props.chartType).filter(
                (key) => key !== "colorToken3" || entry?.colorToken2,
              ),
            ).map((keys) => (
              <div key={keys[0]} className="fieldset-row chart-item-row">
                <ChartItemLookCells
                  keys={keys}
                  entry={entry}
                  choices={choices}
                  onChange={(patch) =>
                    write((entries) =>
                      entries.map((e, i) =>
                        i === index ? patchedItem(e, patch) : e,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </Fragment>
        );
      })}
      <ChartSeriesConfigFooter
        elementId={elementId}
        configField={configField}
        config={config}
        // 범주 색 항목은 범주색 Chart 의 것 — 여기 내지 않는다 (저장은 `write` 가 그대로 남긴다).
        dormant={dormant.filter(
          (entry) =>
            !isChartCategoryIdentity(entry.key) &&
            !isChartShapeIdentity(entry.key),
        )}
        nameOf={(entry) => entry.key}
        isRefInstance={isRefInstance}
        onPatch={onPatch}
      />
    </>
  );
});

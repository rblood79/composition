/**
 * ADR-352 Phase 7 — 프리셋 고르기의 본문: 지금 데이터로 그린 그림 · 이름 · 못 고르는 이유. 열 때만 받는다 (그리기 모듈이
 * 첫 화면에 실리지 않게).
 */
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { Text } from "react-aria-components/Text";
import {
  CHART_DEFAULT_METRICS,
  chartFamilyEpoch,
  chartPartsMissing,
  chartPresetPatch,
  chartRoleLabel,
  computeChartScene,
  loadChartFamily,
  subscribeChartFamilies,
  validateChartRoles,
  type ChartPreset,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { ChartScenePreview, useChartColorVars } from "./ChartScenePreview";

/** 그림의 계산 크기 — 화면에는 카드 폭으로 줄여 보인다. */
const SIZE = { width: 280, height: 170 };
/** 그림에 읽는 행의 상한 — 모양만 본다. */
const PREVIEW_ROWS = 400;

export default function ChartPresetGrid({
  label,
  presets,
  selected,
  data,
  labelOf,
  needs,
  onPick,
}: {
  label: string;
  presets: readonly ChartPreset[];
  selected: string | undefined;
  /** Canvas 가 그리는 입력. */
  data: { props: Record<string, unknown>; rows: readonly ChartRow[] };
  labelOf: (label: string) => string;
  /** 「… 필드가 필요합니다」. */
  needs: (fields: string) => string;
  onPick: (preset: ChartPreset) => void;
}) {
  const epoch = useSyncExternalStore(subscribeChartFamilies, chartFamilyEpoch);
  const colors = useChartColorVars(
    typeof data.props.palette === "string" ? data.props.palette : undefined,
  );
  const cards = useMemo(
    () => {
      const rows = data.rows.slice(0, PREVIEW_ROWS);
      return presets.map((preset) => {
        const props = {
          ...data.props,
          ...chartPresetPatch(preset, data.props),
          showTooltip: false,
          selectionMode: "none",
        } as unknown as ChartProps;
        const scene = computeChartScene(
          props,
          rows,
          SIZE,
          CHART_DEFAULT_METRICS,
        );
        // (표본도 데이터도 없는 차트는 고를 수 있다 — 그릴 것이 없을 뿐이다.)
        const missing =
          rows.length > 0
            ? validateChartRoles(props, rows)
                .filter((d) => d.severity === "error")
                .map(
                  (d) =>
                    chartRoleLabel(props, (d.value ?? "") as never) ??
                    d.value ??
                    "",
                )
            : [];
        return {
          preset,
          scene,
          missing: [...new Set(missing)],
          parts: chartPartsMissing(props),
        };
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- epoch: 묶음을 받으면 다시 그린다
    [presets, data.props, data.rows, epoch],
  );
  // 그리는 묶음은 열 때 한 번씩만 청한다 — 받지 못한 것은 다시 열면 청한다.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const id of cards.flatMap((card) => card.parts)) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      void loadChartFamily(id).catch(() => undefined);
    }
  }, [cards]);
  return (
    <ListBox
      className="chart-preset-grid"
      style={colors}
      aria-label={label}
      // (열자마자 화살표로 고른다 — 목록이 대화상자보다 늦게 와서 스스로 초점을 받는다.)
      autoFocus
      layout="grid"
      items={cards.map((card) => ({ id: card.preset.id, ...card }))}
      dependencies={[cards]}
      selectionMode="single"
      disabledKeys={cards
        .filter((card) => card.missing.length > 0)
        .map((card) => card.preset.id)}
      selectedKeys={selected ? [selected] : []}
      // (고른 것을 다시 누르면 빈 집합이 온다 — 다시 적용한다: 직접 고친 값을 되돌리는 길이다.)
      onSelectionChange={(keys) => {
        const id =
          keys === "all" ? undefined : (keys.values().next().value ?? selected);
        const preset = presets.find((item) => item.id === id);
        if (preset) onPick(preset);
      }}
    >
      {({ preset, scene, missing }) => (
        <ListBoxItem
          id={preset.id}
          textValue={labelOf(preset.label)}
          className="chart-preset-card"
        >
          <ChartScenePreview
            scene={scene}
            fontSize={CHART_DEFAULT_METRICS.fontSize}
          />
          <Text slot="label">{labelOf(preset.label)}</Text>
          {missing.length > 0 ? (
            <Text slot="description">
              {needs(missing.map(labelOf).join(" · "))}
            </Text>
          ) : null}
        </ListBoxItem>
      )}
    </ListBox>
  );
}

import { Fragment, memo } from "react";
import {
  chartColorUsers,
  isChartCategoryIdentity,
  isChartShapeIdentity,
  isChartToneToken,
  releaseChartColor,
  seriesTokenIndex,
  usedColorTokens,
  type ChartCategoryColorItem,
  type ChartItemLookKey,
  type ChartSeriesConfig,
} from "@composition/rendering";
import type { ResolvedField } from "@composition/shared";
import { Button } from "react-aria-components/Button";
import { useI18n } from "@/i18n";
import { PropertySelect } from "../../components/property/PropertySelect";
import "./ChartAuthoringControls.css";
import { readSeriesConfig } from "./chartPresentationPatch";
import {
  ChartItemLookCells,
  isStyledItem,
  patchedItem,
} from "./ChartItemLookCells";
import { ChartSeriesConfigFooter } from "./ChartSeriesConfigFooter";
import type { ChartPaletteChoices } from "./useChartPaletteChoices";
import { useOwnedState } from "./useOwnedState";

/** 한 번에 여는 범주 수 — 범주색 막대는 범주가 수천일 수 있다. */
const PAGE = 20;

const partsOf = (id: string) => JSON.parse(id) as [string, ...string[]];
const nameOfKey = (entry: ChartSeriesConfig): string =>
  partsOf(entry.key).slice(1).join(" › ");

/**
 * 범주색 Chart (pie · 시리즈 하나인 radial · `colorBy: "category"` 막대) 의 범주별 색 — 시리즈 표와 같은
 * `seriesConfig` 에 범주 identity 로 저장한다. 색과 무늬만 정한다: 순서는 `sort`, 이름은 데이터가 정한다.
 * 정한 범주만 저장한다 (항목의 순서에 뜻이 없다). 노드 · 경로 · 부호 · 단계 (`chartSeriesFixedOrder`) 도 같은 칸이다.
 */
export const ChartCategoryColorControls = memo(
  function ChartCategoryColorControls({
    elementId,
    fields,
    items,
    choices,
    lookKeys,
    rolePainted,
    isRefInstance,
    onPatch,
  }: {
    elementId: string;
    fields: ResolvedField[];
    items: readonly ChartCategoryColorItem[];
    choices: ChartPaletteChoices;
    /** 항목이 읽는 모양 (무늬 · 이어지는 색 …) — ADR-352 Phase 7-B. */
    lookKeys: readonly ChartItemLookKey[];
    /** 기본색이 팔레트 번호가 아니다 (역할 칠) — 견본 · 겹침 막기를 내지 않는다. */
    rolePainted?: boolean;
    isRefInstance?: boolean;
    onPatch: (
      patch: Record<string, unknown>,
      force?: readonly string[],
    ) => void;
  }) {
    const { t } = useI18n();
    const [limit, setLimit] = useOwnedState(elementId, PAGE);
    const configField = fields.find((field) => field.key === "seriesConfig");
    const config = readSeriesConfig(configField?.currentValue);
    const byKey = new Map(config.map((entry) => [entry.key, entry]));
    const ids = new Set(items.map((item) => item.id));
    const paletteLength = choices.swatchesWithDefault.length;
    const values = Object.fromEntries(
      fields.map((field) => [field.key, field.currentValue]),
    );
    const users = chartColorUsers(values, items, paletteLength);
    // 색을 정한 범주는 뒤에 있어도 늘 보인다.
    const shown = items.filter(
      (item, index) => index < limit || byKey.has(item.id),
    );
    // 범주가 팔레트보다 많으면 창 · 「기타」 묶음이 기본색 자리를 바꿀 수 있다 — 틀린 견본 대신 비운다.
    const knowsDefault = !rolePainted && items.length <= paletteLength;
    const setColor = (id: string, colorToken: string) => {
      // 그 색을 정해 둔 다른 범주 · 레이어는 「기본」 으로 — 남는 색을 받는다. 역할로 칠하는 항목 (노드 · 단계 …) 은
      //   겹침을 막지 않으니 여러 항목이 같은 색을 쓴다.
      const released = rolePainted
        ? {}
        : releaseChartColor(values, colorToken, id, ids, paletteLength);
      write(id, { colorToken: colorToken || undefined }, released);
    };
    /** 그 항목에 쓰고, 정한 것이 없어지면 항목을 지운다. */
    function write(
      id: string,
      patch: Partial<ChartSeriesConfig>,
      released: Record<string, unknown> = {},
    ) {
      const now = (released.seriesConfig as ChartSeriesConfig[]) ?? config;
      const next = patchedItem(
        now.find((entry) => entry.key === id) ?? { key: id },
        patch,
      );
      const rest = now.filter((entry) => entry.key !== id);
      onPatch({
        ...released,
        seriesConfig: isStyledItem(next) ? [...rest, next] : rest,
      });
    }
    return (
      <>
        {shown.map((item) => {
          const entry = byKey.get(item.id);
          const token = entry?.colorToken;
          // 색과 무늬는 한 줄, 이어지는 색은 그 항목에 정한 것이 있을 때 다음 줄.
          const [first, ...more] = lookKeys.filter(
            (key) => key !== "colorToken3" || entry?.colorToken2,
          );
          const look = (keys: readonly ChartItemLookKey[]) => (
            <ChartItemLookCells
              keys={keys}
              entry={entry}
              choices={choices}
              onChange={(patch) => write(item.id, patch)}
            />
          );
          return (
            <Fragment key={item.id}>
              <div className="fieldset-row chart-item-row">
                <PropertySelect
                  label={item.label}
                  translateLabel={false}
                  value={
                    token !== undefined &&
                    (isChartToneToken(token) ||
                      seriesTokenIndex(token, paletteLength) !== null)
                      ? token
                      : ""
                  }
                  options={choices.options}
                  grid
                  gridSections={choices.gridSections}
                  translateOptions={false}
                  swatches={
                    knowsDefault
                      ? choices.swatchesWithDefault[item.defaultIndex]
                      : choices.swatches
                  }
                  disabledKeys={
                    rolePainted
                      ? []
                      : usedColorTokens(users, item.id, paletteLength)
                  }
                  onChange={(value) => setColor(item.id, value)}
                />
                {first ? look([first]) : null}
              </div>
              {entry && more.length > 0 ? (
                <div className="fieldset-row chart-item-row">{look(more)}</div>
              ) : null}
            </Fragment>
          );
        })}
        {items.length > limit && (
          <div className="chart-actions">
            <Button
              type="button"
              className="control-button"
              onPress={() => setLimit((value) => value + PAGE)}
            >
              {t("chart.moreCategories")} ({items.length - limit})
            </Button>
          </div>
        )}
        <ChartSeriesConfigFooter
          elementId={elementId}
          configField={configField}
          config={config}
          dormant={config.filter(
            (entry) =>
              !ids.has(entry.key) &&
              (isChartCategoryIdentity(entry.key) ||
                isChartShapeIdentity(entry.key)) &&
              partsOf(entry.key)[0] === partsOf(items[0]!.id)[0],
          )}
          nameOf={nameOfKey}
          isRefInstance={isRefInstance}
          onPatch={onPatch}
        />
      </>
    );
  },
);

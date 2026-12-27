/**
 * ADR-352 Phase 5 (G5) — 차트의 표. 그림 자리에 같은 데이터를 RAC Table 로 보인다. 값은 툴팁과 같은 함수가 낸 글자다
 * (`chartTable`). 켠 차트가 표를 처음 열 때 받는 chunk 다.
 *
 * 그림은 지우지 않고 가린다 — 구간 · 숨긴 계열 · 창이 그대로 남아 돌아오면 이어진다. 가린 동안에는 초점 · 낭독에서도 빠진다
 * (`visibility: hidden`). 많은 행은 쪽으로 나눈다.
 */
import { useMemo, useState, type CSSProperties } from "react";
import {
  Button,
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
} from "react-aria-components";
import { useLocalizedStringFormatter } from "@react-aria/i18n";
import {
  chartFieldTable,
  chartTable,
  type ChartSize,
  type Rect,
} from "@composition/rendering";
import type { ChartMoment } from "../source/chartSource";

type Vars = Record<string, string | number | boolean> | undefined;
const TEXT = {
  "en-US": {
    item: "Item",
    none: "No data",
    span: (v: Vars) => `${v?.from}–${v?.to} of ${v?.all}`,
    computed: "Calculated from the data",
    partial: "Some items are not listed",
    prev: "Previous rows",
    next: "Next rows",
  },
  "ko-KR": {
    item: "항목",
    none: "값 없음",
    span: (v: Vars) => `${v?.all}개 중 ${v?.from}–${v?.to}`,
    computed: "데이터에서 계산한 값",
    partial: "일부 항목은 빠져 있음",
    prev: "이전 행",
    next: "다음 행",
  },
};

const PAGE = 100;
const LINE = "1px solid var(--chart-grid, currentColor)";
const cell: CSSProperties = {
  padding: "6px 8px",
  borderBlockEnd: LINE,
  textAlign: "end",
  whiteSpace: "nowrap",
  outlineOffset: -2,
};
const start: CSSProperties = { ...cell, textAlign: "start" };
const ring = (on: boolean) => ({
  outline: on ? "2px solid currentColor" : "none",
});

export function ChartTable({
  moment,
  size,
  box,
}: {
  moment: ChartMoment;
  size: ChartSize;
  /** 도구 줄 아래의 자리. */
  box: Rect;
}) {
  const strings = useLocalizedStringFormatter(TEXT, "@composition/chart-table");
  const { props, rows, metrics, view, field, place, label } = moment;
  const hiddenKey = JSON.stringify(view.hiddenSeries ?? null);
  const table = useMemo(
    () =>
      field && place
        ? chartFieldTable(
            props,
            rows,
            field,
            place.series.map((own) => own.label),
          )
        : chartTable(props, rows, metrics, view.hiddenSeries, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hiddenKey: 숨긴 계열의 내용
    [
      props,
      rows,
      metrics,
      field,
      place,
      hiddenKey,
      // (화면 크기로 칸이 정해지는 종류만.)
      props.chartType === "hexbin" ? size : null,
    ],
  );
  const [asked, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(table.count / PAGE) - 1);
  const page = Math.min(asked, last);
  const from = page * PAGE;
  const shown = Array.from(
    { length: Math.min(PAGE, table.count - from) },
    (_, i) => ({ id: from + i, ...table.row(from + i) }),
  );
  const path = props.drill?.path ?? [];
  const turn = (by: number, name: "prev" | "next", glyph: string) => (
    <Button
      aria-label={strings.format(name)}
      isDisabled={by < 0 ? page === 0 : page === last}
      onPress={() => setPage(page + by)}
      style={({ isFocusVisible, isDisabled }) => ({
        ...ring(isFocusVisible),
        width: 24,
        height: 24,
        minWidth: 0,
        padding: 0,
        border: LINE,
        borderRadius: 4,
        background: "transparent",
        color: "inherit",
        opacity: isDisabled ? 0.4 : 1,
      })}
    >
      {glyph}
    </Button>
  );
  return (
    <div
      data-chart-table=""
      style={{
        position: "absolute",
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        display: "flex",
        flexDirection: "column",
        fontSize: metrics.fontSize,
        color: "var(--chart-text, currentColor)",
        zIndex: 3,
      }}
    >
      <div
        // (표가 상자보다 크면 상자가 스크롤한다 — 머리글은 남는다.)
        style={{ flex: 1, minHeight: 0, overflow: "auto", borderTop: LINE }}
      >
        <Table
          aria-label={[label, ...path].join(", ")}
          className="chart-table"
          style={{
            width: "100%",
            minWidth: Math.min(size.width, 80 * (table.columns.length + 1)),
            borderCollapse: "separate",
            borderSpacing: 0,
          }}
        >
          <TableHeader className="chart-table-head">
            {[table.head || strings.format("item"), ...table.columns].map(
              (name, i) => (
                <Column
                  key={i}
                  id={`c${i}`}
                  isRowHeader={i === 0}
                  className="chart-table-column"
                  style={({ isFocusVisible }) => ({
                    ...(i === 0 ? start : cell),
                    ...ring(isFocusVisible),
                    position: "sticky",
                    top: 0,
                    background: "var(--chart-tooltip-bg, Canvas)",
                    fontWeight: 600,
                  })}
                >
                  {name}
                </Column>
              ),
            )}
          </TableHeader>
          <TableBody className="chart-table-body">
            {shown.map((own) => (
              <Row
                key={own.id}
                id={own.id}
                className="chart-table-row"
                style={({ isFocusVisible }) => ring(isFocusVisible)}
              >
                {[own.title, ...own.cells].map((text, i) => (
                  <Cell
                    key={i}
                    className="chart-table-cell"
                    style={({ isFocusVisible }) => ({
                      ...(i === 0 ? start : cell),
                      ...ring(isFocusVisible),
                    })}
                  >
                    {text ?? (
                      <span aria-label={strings.format("none")} role="img">
                        —
                      </span>
                    )}
                  </Cell>
                ))}
              </Row>
            ))}
          </TableBody>
        </Table>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          paddingBlockStart: 4,
          minHeight: 28,
        }}
      >
        <span data-chart-table-count="">
          {[
            strings.format("span", {
              from: table.count ? from + 1 : 0,
              to: from + shown.length,
              all: table.count.toLocaleString(),
            }),
            ...(table.computed ? [strings.format("computed")] : []),
            ...(table.partial ? [strings.format("partial")] : []),
          ].join(" · ")}
        </span>
        {last > 0 ? (
          <>
            {turn(-1, "prev", "‹")}
            {turn(1, "next", "›")}
          </>
        ) : null}
      </div>
    </div>
  );
}

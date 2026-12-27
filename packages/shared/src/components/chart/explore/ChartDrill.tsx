/**
 * ADR-352 Phase 5 (G5) — 드릴다운 (treemap · sunburst). 들어간 자리는 문서 밖의 방문자 상태이고, 그리기는 `View` (Chart 의 몸통)
 * 하나가 한다 — 여기는 자리와 경로 표시줄만 가진다. 켠 차트만 받는 chunk 다.
 *
 * 들어가는 길: 표식 누르기 (선택 · 실행 · 고정이 모두 꺼진 차트만 — ADR-327 §6 의 8, 기존 실행 길 그대로), 하위 가지 메뉴,
 * 가지 범례. 뒤의 둘과 경로 표시줄은 RAC 요소라 늘 된다.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Breadcrumb,
  Breadcrumbs,
  Button,
  Link,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  type PressEvent,
} from "react-aria-components";
import { useLocalizedStringFormatter } from "@react-aria/i18n";
import {
  chartCrumbBox,
  chartDrillPlaces,
  type ChartProps as SceneProps,
} from "@composition/rendering";
import type {
  ChartDrillBar,
  ChartRefind,
  ChartViewComponent,
  ChartViewProps,
} from "../source/chartSource";

type Vars = Record<string, string | number | boolean> | undefined;
const TEXT = {
  "en-US": {
    path: "Chart path",
    all: "All",
    open: "Open a branch",
    enter: (v: Vars) => `Open ${v?.name}`,
    lost: (v: Vars) => `“${v?.name}” is no longer in the data`,
  },
  "ko-KR": {
    path: "차트 경로",
    all: "전체",
    open: "하위 가지 열기",
    enter: (v: Vars) => `${v?.name} 열기`,
    lost: (v: Vars) => `「${v?.name}」 이(가) 데이터에 없습니다`,
  },
};

const NO_ROWS: NonNullable<ChartViewProps["data"]> = [];
const TOP: readonly string[] = [];

export function ChartDrill({
  View,
  input,
}: {
  View: ChartViewComponent;
  input: ChartViewProps;
}) {
  const strings = useLocalizedStringFormatter(TEXT, "@composition/chart-drill");
  const scene = input as unknown as SceneProps;
  const { data = NO_ROWS, selectionMode, onAction, tooltipPin } = input;
  // 경로의 뜻 — 읽는 열과 원천이 바뀌면 같은 이름이라도 다른 가지다.
  const fields = JSON.stringify([
    input.chartType,
    input.pathFields,
    input.dataSource?.split("\n")[1],
  ]);
  const placeOf = useMemo(
    () => chartDrillPlaces(scene, data),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 트리는 경로 열과 값 열만 읽는다
    [data, fields, JSON.stringify(input.metric)],
  );
  const [state, setState] = useState<{
    fields: string;
    path: readonly string[];
    lost?: string;
  }>({ fields, path: TOP });
  const asked = state.fields === fields ? state.path : TOP;
  const place = placeOf(asked);
  // 가지가 사라졌다 — 남은 가장 가까운 조상에 서고 까닭을 적는다. (읽는 중의 빈 행은 사라진 것이 아니다.)
  const gone = place.path.length < asked.length && data.length > 0;
  if (state.fields !== fields) setState({ fields, path: TOP });
  else if (gone)
    setState({ fields, path: place.path, lost: asked[place.path.length]! });

  /**
   * 다음 그림에서 키보드가 설 표식의 key — 올라가면 나온 가지, 들어가면 첫 표식 (`""`). 그림에서 눌렀으면 그 그림이 그려지며
   * 쓰고 (`refind`), 버튼으로 옮겼으면 초점이 그림에 들어올 때 쓴다 (`landing`).
   */
  const land = useRef<{ key: string; focus: boolean } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const go = (path: readonly string[], focus = false) => {
    land.current = {
      key:
        path.length < asked.length
          ? JSON.stringify(asked.slice(0, path.length + 1))
          : "",
      focus,
    };
    setState({ fields, path });
  };
  // (render 는 두 번 돌 수 있어 거기서 지우지 않는다.)
  useEffect(() => {
    if (!land.current?.focus) land.current = null;
  });
  const enter = (key: string) => go(JSON.parse(key) as string[]);
  /** 버튼으로 옮기면 누른 것이 사라진다 — 초점은 그림으로, 키보드였으면 이어서 설 표식까지. */
  const move = (path: readonly string[], by: PressEvent["pointerType"]) => {
    go(path, by === "keyboard" || by === "virtual");
    requestAnimationFrame(() => focusPlot());
  };
  /** (표를 열어 그림이 가려져 있으면 표 버튼으로 — 가린 요소는 초점을 받지 못한다.) */
  const focusPlot = () => {
    const chart = root.current?.parentElement;
    const plot = chart?.querySelector<HTMLElement>("[data-chart-targets]");
    (plot && getComputedStyle(plot).visibility !== "hidden"
      ? plot
      : chart?.querySelector<HTMLElement>('[data-chart-range-tool="table"]')
    )?.focus({ preventScroll: true });
  };
  /**
   * 메뉴는 닫히며 초점을 제 버튼에 돌려준다. 고른 가지에 더 들어갈 것이 없으면 그 버튼이 꺼져 초점이 사라진다 — 메뉴가 화면에서
   * 빠지기를 기다려 (닫힘 전환의 길이는 테마가 정한다) 그림으로 보낸다.
   */
  const menu = useRef<HTMLDivElement>(null);
  const choose = (path: readonly string[]) => {
    const last = placeOf(path).branches.length === 0;
    go(path, last);
    const list = menu.current;
    const leave = () => {
      if (list?.isConnected) requestAnimationFrame(leave);
      else focusPlot();
    };
    if (last) leave();
  };
  const refind = useMemo<ChartRefind>(() => {
    type Options = Parameters<ChartRefind>[2];
    const spot = (options: Options) =>
      land.current && options.length > 0
        ? Math.max(
            0,
            options.findIndex((o) => o.key === land.current!.key),
          )
        : -1;
    return Object.assign(
      ((held, under, options) =>
        held.by === "pointer" ? under() : spot(options)) as ChartRefind,
      {
        landing: (options: Options) => {
          const at = land.current?.focus ? spot(options) : -1;
          land.current = null;
          return at;
        },
      },
    );
  }, []);

  const press =
    (selectionMode ?? "none") === "none" && !onAction && tooltipPin !== true;
  const view = useMemo(
    () => ({ path: place.path, press }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 경로의 내용
    [JSON.stringify(place.path), press],
  );
  const bar: ChartDrillBar = ({
    scene: drawn,
    props,
    size,
    metrics,
    legend,
  }) => {
    const box = chartCrumbBox(props, size, metrics);
    if (!box) return null;
    const text = { fontSize: metrics.fontSize, color: "var(--chart-text)" };
    const crumbs = [
      { label: "All", name: strings.format("all"), path: TOP },
      ...place.path.map((label, i) => ({
        label,
        name: label,
        path: place.path.slice(0, i + 1),
      })),
    ];
    return (
      <div
        ref={root}
        data-chart-drill={place.path.length}
        style={{
          ...text,
          position: "absolute",
          left: box.x,
          top: box.y,
          width: box.w,
          height: box.h,
          display: "flex",
          alignItems: "center",
          gap: 6,
          zIndex: 4,
        }}
      >
        <MenuTrigger>
          <Button
            aria-label={strings.format("open")}
            data-chart-drill-open=""
            isDisabled={place.branches.length === 0}
            style={({ isHovered, isFocusVisible, isDisabled }) => ({
              flex: "none",
              width: box.h,
              height: box.h,
              minWidth: 0,
              minHeight: 0,
              margin: 0,
              padding: 0,
              boxSizing: "border-box",
              border: "1px solid var(--chart-grid, currentColor)",
              borderRadius: 4,
              background: isHovered
                ? "color-mix(in srgb, var(--chart-grid) 35%, transparent)"
                : "transparent",
              color: "inherit",
              opacity: isDisabled ? 0.4 : 1,
              outline: isFocusVisible ? "2px solid currentColor" : "none",
              outlineOffset: 1,
            })}
          >
            <svg
              aria-hidden="true"
              width={12}
              height={12}
              style={{ display: "block", margin: "auto" }}
            >
              <path
                d="M3,4.5 L6,7.5 L9,4.5"
                fill="none"
                stroke="currentColor"
              />
            </svg>
          </Button>
          <Popover
            placement="bottom start"
            style={{ maxHeight: "50vh", overflow: "auto" }}
          >
            <Menu
              ref={menu}
              aria-label={strings.format("open")}
              onAction={(key) => choose(JSON.parse(String(key)) as string[])}
            >
              {place.branches.map(({ key, label }) => (
                <MenuItem key={key} id={key} textValue={label}>
                  {label}
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
        <Breadcrumbs
          aria-label={strings.format("path")}
          className="chart-crumbs"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            minWidth: 0,
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {crumbs.map((own, i) => (
            <Breadcrumb
              key={i}
              id={i}
              className="chart-crumb"
              style={{
                display: "flex",
                gap: 6,
                minWidth: 0,
                ...(i === 0 ? { flex: "none" } : {}),
              }}
            >
              {i > 0 ? <span aria-hidden="true">›</span> : null}
              <Link
                aria-label={own.name}
                className="chart-crumb-link"
                onPress={(e) => move(own.path, e.pointerType)}
                style={({ isCurrent, isHovered, isFocusVisible }) => ({
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: "inherit",
                  cursor: isCurrent ? "default" : "pointer",
                  fontWeight: isCurrent && i > 0 ? 600 : "inherit",
                  textDecoration:
                    isHovered && !isCurrent ? "underline" : "none",
                  outline: isFocusVisible ? "2px solid currentColor" : "none",
                  outlineOffset: 1,
                })}
              >
                {own.label}
              </Link>
            </Breadcrumb>
          ))}
        </Breadcrumbs>
        <span
          role="status"
          data-chart-drill-lost=""
          style={{
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {state.lost ? strings.format("lost", { name: state.lost }) : null}
        </span>
        {/* 가지 범례 — 글자는 그림이 그리고, 들어갈 수 있는 항목의 자리에 투명한 버튼을 얹는다. */}
        {drawn.legend?.items.map((item) =>
          item.id === undefined ? null : (
            <Button
              key={item.id}
              data-chart-legend-key={item.focusKey}
              aria-label={strings.format("enter", { name: item.label })}
              onPress={(e) =>
                move(JSON.parse(item.id!) as string[], e.pointerType)
              }
              onPointerEnter={legend.note}
              onPointerDown={legend.note}
              onPointerMove={legend.note}
              style={({ isFocusVisible }) => ({
                ...legend.hit(item.hit, isFocusVisible),
                left: item.hit.x - box.x,
                top: item.hit.y - box.y,
              })}
            />
          ),
        )}
      </div>
    );
  };
  return (
    <View
      {...input}
      {...(press ? { onAction: enter } : {})}
      source={{ refind, drill: { view, bar } }}
    />
  );
}

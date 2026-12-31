/**
 * Layout Preset Definitions
 *
 * **슬롯은 자기 배치를 스스로 선언한다 (2026-07-26)**: `containerStyle` 만으로는 슬롯이
 * 놓일 자리가 정해지지 않는다. 빈 Slot 은 콘텐츠 크기가 0 이라, 주축 크기를 주지 않으면
 * 레이아웃 엔진이 0 을 산출해 캔버스에 아무것도 그려지지 않는다 (실측: fullscreen 적용 후
 * content 슬롯이 `width 0` → 프레임이 빈 채로 보임). grid 프리셋은 `gridTemplateAreas` 를
 * 컨테이너에만 두고 슬롯에 배치를 안 줘서 auto-placement 로 겹쳤다. 그래서 모든 슬롯이
 * `defaultStyle` 로 주축 크기(flex) 또는 배치(grid line)를 명시한다.
 *
 * **좁은 폭에서는 줄이지 않고 형태를 바꾼다 (ADR-168)**: 사이드바를 250px 그대로 두면
 * 390px 뷰포트에서 콘텐츠가 140px 이 되고, 고정폭 합이 뷰포트를 넘는 프리셋은 아예 성립하지
 * 않는다. 레퍼런스 네 출처(M3 canonical layout / Apple HIG split view / Wroblewski column
 * drop / Framer·Webflow 템플릿)가 같은 결론으로 수렴한다 — **mobile 에서는 세로로 스택한다.**
 *
 * 그 전환은 컨테이너 `display: grid → flex` 한 줄로 끝난다. 슬롯이 grid 배치와 flex 크기를
 * **병기**하기 때문이다: grid 모드에서 `flex`/`minHeight` 는 배치에 영향을 주지 않고, flex
 * 모드에서 grid line 은 무시된다. 덕분에 슬롯 트리가 평면으로 유지되고 이름 없는 wrapper
 * 노드가 생기지 않는다.
 *
 * 트랙은 명시 나열한다. 2026-07-25 실측의 `minmax(60px, auto)` 비정상값 (슬롯 폭 1920 /
 * header 570) 은 ADR-923 이후 수리되어 Chrome 과 일치하고 (TAFFY_UPSTREAM_DELTA_2026-09.md
 * §2 P0725), 정수 `repeat(N, …)` 도 ADR-206 Phase 2 가 토큰 수준에서 펼친다 — 둘 다 이제
 * 회피 사유가 아니다. auto-fill / auto-fit (같은 문서 §2 G1 · G1b) 도 2026-09-07 ⑥ 에서
 * 수리됐다 (§7.2.3.2 반복 수 · auto-fit 빈 트랙 collapse · 라인 이름). 즉 **엔진 회피 사유는
 * 남지 않았다** — 명시 나열은 이제 슬롯 ↔ 트랙 1:1 매핑을 평면으로 유지하는 설계 선택이고,
 * R3 정적 게이트는 그 선택을 잠근다 (repeat 을 쓰고 싶은 preset 이 생기면 게이트를 그때 푼다).
 */

import type { CSSProperties } from "react";

import type {
  LayoutPreset,
  PresetCategory,
  PresetCategoryMeta,
  ResponsiveStyleSet,
} from "./types";

/**
 * 빈 Slot 의 오소링 최소 크기(px).
 *
 * 주축이 auto 인 자리(flex column 의 header/footer 밴드, grid 의 `auto` row)에서 빈 슬롯은
 * 0 이 된다. 하한을 둬 자식이 들어오면 그만큼 자라되, 빈 상태에서도 보이고 drop 대상으로
 * 잡히게 한다.
 *
 * 이 하한의 거처는 **프리셋**이다 — catalog `Slot.sizes.*.height` 가 아니다. Slot 은 고유
 * 높이가 없는 배치 자리라 catalog 쪽은 `height: 0`(body/frame 과 동일 표기)이고, 거기에
 * 값을 두면 Style 패널 Transform 이 그것을 슬롯의 높이로 표시한다 (2026-07-27 정정).
 */
export const EMPTY_SLOT_MIN_HEIGHT = 60;

/** 목록 pane 은 행이 여러 개 보여야 목록으로 읽힌다 — 밴드보다 큰 하한. */
const LIST_SLOT_MIN_HEIGHT = 120;

/** 남는 주축 공간을 채우는 슬롯 (content 계열). */
const FLEXIBLE_SLOT: CSSProperties = {
  flex: "1",
  minHeight: EMPTY_SLOT_MIN_HEIGHT,
};

/** 콘텐츠 높이만큼만 차지하는 밴드 슬롯 (header/footer 계열). */
const BAND_SLOT: CSSProperties = { minHeight: EMPTY_SLOT_MIN_HEIGHT };

/**
 * mobile 세로 스택 전환 — 컨테이너 한 줄.
 *
 * grid 컨테이너를 flex column 으로 바꾸면 슬롯의 grid line 이 전부 무시되고 정의 순서대로
 * 쌓인다. 슬롯마다 override 를 쓸 필요가 없다.
 */
const STACK_ON_MOBILE: ResponsiveStyleSet = {
  mobile: { display: "flex", flexDirection: "column" },
};

/**
 * grid 슬롯 배치 — **이름과 숫자 line 을 함께** 낸다.
 *
 * `gridArea` 이름만 주면 레이아웃 엔진이 배치를 해석하지 못하고 auto-placement 로 degrade
 * 한다 (rules/layout-engine.md §"Grid area 이름 해석"). DOM/CSS 경로는 이름을, Skia 경로는
 * 숫자 line 을 소비하므로 둘을 병기해야 두 렌더 결과가 일치한다.
 *
 * @param area   `gridTemplateAreas` 에 선언된 영역 이름
 * @param column `[start, end]` 열 line (1-based, end 는 exclusive)
 * @param row    `[start, end]` 행 line
 */
function gridSlot(
  area: string,
  column: readonly [number, number],
  row: readonly [number, number],
  extra: CSSProperties = {},
): CSSProperties {
  return {
    gridArea: area,
    gridColumnStart: String(column[0]),
    gridColumnEnd: String(column[1]),
    gridRowStart: String(row[0]),
    gridRowEnd: String(row[1]),
    ...extra,
  };
}

/**
 * grid line 만 바꾸는 breakpoint override.
 *
 * `gridArea` 이름은 싣지 않는다 — shorthand 와 longhand 가 같은 breakpoint 에서 함께 나가면
 * 둘 다 `!important` 동일 특정도라 emit 순서가 승자를 정한다 (ADR-168 리뷰 M3). 이름은 base
 * 에 남아 있고 override 는 숫자 line 만 옮긴다.
 */
function gridSlotLines(
  column: readonly [number, number],
  row: readonly [number, number],
): CSSProperties {
  return {
    gridColumnStart: String(column[0]),
    gridColumnEnd: String(column[1]),
    gridRowStart: String(row[0]),
    gridRowEnd: String(row[1]),
  };
}

/** Dashboard header 에 처음부터 들어가는 원본 (`SlotDefinition.content`). */
const BUTTON_ORIGIN_ID = "lib:definition:origin-component-button";
const BREADCRUMBS_ORIGIN_ID = "lib:definition:origin-component-breadcrumbs";

/** Library 원본 id — `instanceOf` 슬롯이 이 원본의 instance 로 선다 (ADR-304, Phase 0 확정). */
export const APP_HEADER_NAVIGATION_ORIGIN_ID =
  "lib:definition:origin-component-appheader--navigation";
export const APP_HEADER_SEARCH_ORIGIN_ID =
  "lib:definition:origin-component-appheader--search";
export const SIDE_NAV_PANEL_ORIGIN_ID =
  "lib:definition:origin-component-sidenavpanel";
export const SIDE_NAV_PANEL_END_ORIGIN_ID =
  "lib:definition:origin-component-sidenavpanel--end";
/** 부메뉴 카드가 처음부터 담는 SideNav — 놓이면 Pages 에 연결된다 (ADR-337). */
export const SIDE_NAV_ORIGIN_ID = "lib:definition:origin-component-sidenav";

/** App frame 사이드 패널의 작성 폭 (사용자 결정 2 — 200). 접힘 42 는 rule 이 작성 폭을 이긴다. */
const APP_SIDENAV_WIDTH = "200px";
/** SideNavPanel 접힘 폭 (S2 42) — 빈 왼쪽 슬롯의 최소 폭. */
const COLLAPSED_PANEL_WIDTH = "42px";

/** App frame 의 틀 · 본문 카드 색과 모서리 (ADR-340 — layer-1 · base · 16). 카드 바깥 간격은 두지 않는다. */
const APP_FRAME_SURFACE: CSSProperties = {
  backgroundColor: "var(--bg-overlay)",
  // 페이지 본문의 `overflow: auto` 는 sticky 헤더 · 사이드를 같이 스크롤시킨다 (ADR-340 G0 R2).
  overflow: "visible",
};
const APP_MAIN_CARD: CSSProperties = {
  backgroundColor: "var(--bg)",
  borderRadius: "var(--radius-xl)",
};
/** 헤더는 스크롤 중에도 남고 사이드보다 위다. 높이 56 은 헤더 원본이 정한다. */
const APP_HEADER_PLACEMENT: CSSProperties = {
  position: "sticky",
  top: 0,
  zIndex: 2,
  flexBasis: "auto",
  flexShrink: 0,
};

/** App frame 의 두 열 격자 — 열 `auto 1fr` 이라 접힘 · 숨김 뒤 빈 열이 남지 않는다. */
const APP_SHELL_CONTAINER: CSSProperties = {
  display: "grid",
  gridTemplateAreas: `
    "header header"
    "nav main"
  `,
  gridTemplateColumns: "auto 1fr",
  gridTemplateRows: "auto 1fr",
  minHeight: "100vh",
  ...APP_FRAME_SURFACE,
};

const APP_SHELL_SLOTS = (navOrigin: string): LayoutPreset["slots"] => [
  {
    name: "header",
    required: false,
    description: "App header",
    instanceOf: APP_HEADER_SEARCH_ORIGIN_ID,
    defaultStyle: gridSlot("header", [1, 3], [1, 2], APP_HEADER_PLACEMENT),
  },
  {
    name: "nav",
    required: false,
    description: "Side navigation",
    instanceOf: navOrigin,
    // 화면 높이만큼 남고 (두 행을 차지) 헤더가 그 위 56 을 덮는다 — `calc()` 는 저장할 수 없다.
    defaultStyle: gridSlot("nav", [1, 2], [1, 3], {
      width: APP_SIDENAV_WIDTH,
      height: "100vh",
      paddingTop: 56,
      position: "sticky",
      top: 0,
      zIndex: 1,
      alignSelf: "start",
    }),
    responsiveStyle: { mobile: { display: "none" } },
  },
  {
    name: "main",
    required: true,
    description: "Main content",
    // 본문 뒤에 놓인 요소가 남은 높이를 다 가져가도 빈 본문은 하한만큼 남는다 (다른 프리셋의 main 과 같다).
    defaultStyle: gridSlot("main", [2, 3], [2, 3], {
      flex: "1",
      minWidth: 0,
      minHeight: EMPTY_SLOT_MIN_HEIGHT,
      ...APP_MAIN_CARD,
    }),
  },
];

/**
 * App Shell + 부메뉴 — 아이콘 · 이름 rail (`nav`) · 부메뉴 카드 (`sub`) · 본문 세 열. 헤더는 둘째 열부터
 * 끝까지다. 부메뉴가 어느 구역을 보일지는 SideNav 의 필터로 정한다 (현재 구역을 값으로 쓰는 출처는 없다).
 */
const APP_SHELL_SUB_CONTAINER: CSSProperties = {
  ...APP_SHELL_CONTAINER,
  gridTemplateAreas: `
    "header header header"
    "nav sub main"
  `,
  gridTemplateColumns: "auto auto 1fr",
};
const APP_SHELL_SUB_SLOTS = (): LayoutPreset["slots"] => {
  const [header, nav, main] = APP_SHELL_SLOTS(SIDE_NAV_PANEL_ORIGIN_ID);
  return [
    {
      ...header!,
      defaultStyle: {
        ...header!.defaultStyle,
        ...gridSlotLines([1, 4], [1, 2]),
      },
    },
    nav!,
    {
      name: "sub",
      required: false,
      description: "Sub navigation card",
      element: "nav",
      ariaLabel: "Section",
      content: [{ key: "nav", definitionId: SIDE_NAV_ORIGIN_ID }],
      defaultStyle: gridSlot("sub", [2, 3], [2, 3], {
        width: "220px",
        padding: 8,
        alignSelf: "start",
        ...APP_MAIN_CARD,
      }),
      responsiveStyle: { mobile: { display: "none" } },
    },
    {
      ...main!,
      defaultStyle: {
        ...main!.defaultStyle,
        ...gridSlotLines([3, 4], [2, 3]),
      },
    },
  ];
};

/** Content area (ADR-340 Decision 6) — 적용한 영역은 투명해지고 안쪽 슬롯이 카드가 된다. */
const CONTENT_CONTAINER: CSSProperties = {
  backgroundColor: "transparent",
  borderRadius: 0,
};
const CONTENT_CARD: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  backgroundColor: "var(--bg)",
  borderRadius: "var(--radius-xl)",
  minHeight: EMPTY_SLOT_MIN_HEIGHT,
};
/** List-detail 의 목록 폭 · Settings 의 설명 열 폭 · Centered 의 좁은 열 폭. */
const CONTENT_LIST_WIDTH = "280px";
const CONTENT_LABEL_WIDTH = "220px";
const CONTENT_NARROW_WIDTH = "360px";
/** 열 · 행이 나뉜 content grid 의 한 칸 — 이름을 영역 이름과 같게 둔다. */
const gridCard = (
  name: string,
  column: readonly [number, number],
  row: readonly [number, number],
  extra: CSSProperties = {},
): CSSProperties =>
  gridSlot(name, column, row, {
    ...CONTENT_CARD,
    minHeight: LIST_SLOT_MIN_HEIGHT,
    ...extra,
  });
/** Settings 의 설명 칸 — 카드 바탕 없이 글자만 놓인다. */
const LABEL_CELL: CSSProperties = { backgroundColor: "transparent" };
const contentSection = (
  name: string,
  description: string,
  defaultStyle: CSSProperties,
  extra: Partial<LayoutPreset["slots"][number]> = {},
): LayoutPreset["slots"][number] => ({
  name,
  element: "section",
  required: false,
  description,
  ariaLabel: description,
  defaultStyle,
  ...extra,
});

export const LAYOUT_PRESETS: Record<string, LayoutPreset> = {
  // ========== App frame (ADR-304) ==========
  "app-header": {
    id: "app-header",
    name: "App Header",
    description: "Header with navigation + Main content",
    category: "appframe",
    scope: "frame",
    slots: [
      {
        name: "header",
        required: false,
        description: "App header",
        instanceOf: APP_HEADER_NAVIGATION_ORIGIN_ID,
        defaultStyle: APP_HEADER_PLACEMENT,
      },
      {
        name: "main",
        required: true,
        description: "Main content",
        defaultStyle: { ...FLEXIBLE_SLOT, ...APP_MAIN_CARD },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "column",
      minHeight: "100vh",
      ...APP_FRAME_SURFACE,
    },
  },

  "app-shell": {
    id: "app-shell",
    name: "App Shell",
    description: "Header + Side navigation + Main content",
    category: "appframe",
    scope: "frame",
    slots: APP_SHELL_SLOTS(SIDE_NAV_PANEL_ORIGIN_ID),
    containerStyle: APP_SHELL_CONTAINER,
  },

  "app-shell-end": {
    id: "app-shell-end",
    name: "App Shell (End section)",
    description: "App Shell whose side navigation has an end section",
    category: "appframe",
    scope: "frame",
    slots: APP_SHELL_SLOTS(SIDE_NAV_PANEL_END_ORIGIN_ID),
    containerStyle: APP_SHELL_CONTAINER,
  },

  "app-shell-sub": {
    id: "app-shell-sub",
    name: "App Shell + Sub nav",
    description:
      "Header + Side navigation + Sub navigation card + Main content",
    category: "appframe",
    scope: "frame",
    slots: APP_SHELL_SUB_SLOTS(),
    containerStyle: APP_SHELL_SUB_CONTAINER,
    responsiveContainerStyle: STACK_ON_MOBILE,
  },

  // ========== Content area (ADR-340) ==========
  // 영역 사이 간격(gap) · margin 은 두지 않는다 (사용자 결정 2026-12-12).
  "content-single": {
    id: "content-single",
    name: "Single",
    description: "One content card",
    category: "content",
    scope: "content",
    slots: [
      {
        name: "main",
        required: true,
        description: "Content",
        ariaLabel: "Content",
        defaultStyle: { ...CONTENT_CARD, flex: "1" },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "column",
      ...CONTENT_CONTAINER,
    },
  },

  "content-index": {
    id: "content-index",
    name: "Index",
    description: "Search · filter bar + table",
    category: "content",
    scope: "content",
    slots: [
      contentSection("header", "Toolbar", CONTENT_CARD),
      {
        name: "main",
        required: true,
        description: "Content",
        ariaLabel: "Content",
        defaultStyle: { ...CONTENT_CARD, flex: "1" },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "column",
      ...CONTENT_CONTAINER,
    },
  },

  "content-dashboard": {
    id: "content-dashboard",
    name: "Dashboard",
    description: "Four stats + chart (2/3) · side (1/3) + table",
    category: "content",
    scope: "content",
    slots: [
      {
        name: "main",
        required: true,
        description: "Content",
        ariaLabel: "Content",
        defaultStyle: gridCard("main", [1, 4], [1, 2]),
      },
      ...(
        [
          ["stat-2", "s2", [4, 7], [1, 2]],
          ["stat-3", "s3", [7, 10], [1, 2]],
          ["stat-4", "s4", [10, 13], [1, 2]],
        ] as const
      ).map(([name, area, column, row], index) =>
        contentSection(name, `Stat ${index + 2}`, gridCard(area, column, row)),
      ),
      contentSection("chart", "Chart", gridCard("chart", [1, 9], [2, 3])),
      contentSection("aside", "Side", gridCard("aside", [9, 13], [2, 3])),
      contentSection(
        "table",
        "Table",
        gridCard("table", [1, 13], [3, 4], {
          flex: "1",
        }),
      ),
    ],
    containerStyle: {
      display: "grid",
      gridTemplateAreas: `
        "main main main s2 s2 s2 s3 s3 s3 s4 s4 s4"
        "chart chart chart chart chart chart chart chart aside aside aside aside"
        "table table table table table table table table table table table table"
      `,
      gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr 1fr 1fr 1fr 1fr 1fr 1fr 1fr",
      gridTemplateRows: "auto auto 1fr",
      ...CONTENT_CONTAINER,
    },
    responsiveContainerStyle: STACK_ON_MOBILE,
  },

  "content-supporting": {
    id: "content-supporting",
    name: "Supporting pane",
    description: "Content (2/3) + supporting card (1/3)",
    category: "content",
    scope: "content",
    slots: [
      {
        name: "main",
        required: true,
        description: "Content",
        ariaLabel: "Content",
        defaultStyle: { ...CONTENT_CARD, flex: "1", minWidth: 0 },
      },
      {
        name: "aside",
        required: false,
        description: "Supporting card",
        ariaLabel: "Details",
        defaultStyle: {
          ...CONTENT_CARD,
          width: "33%",
          flexShrink: 0,
        },
        responsiveStyle: { mobile: { width: "100%" } },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "row",
      ...CONTENT_CONTAINER,
    },
    responsiveContainerStyle: { mobile: { flexDirection: "column" } },
  },

  "content-list-detail": {
    id: "content-list-detail",
    name: "List-detail",
    description: "Narrow list + detail",
    category: "content",
    scope: "content",
    slots: [
      contentSection(
        "list",
        "List",
        {
          ...CONTENT_CARD,
          width: CONTENT_LIST_WIDTH,
          flexShrink: 0,
          minHeight: LIST_SLOT_MIN_HEIGHT,
        },
        { required: true, responsiveStyle: { mobile: { width: "100%" } } },
      ),
      {
        name: "main",
        required: true,
        description: "Detail",
        ariaLabel: "Detail",
        defaultStyle: { ...CONTENT_CARD, flex: "1", minWidth: 0 },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "row",
      ...CONTENT_CONTAINER,
    },
    responsiveContainerStyle: { mobile: { flexDirection: "column" } },
  },

  "content-feed": {
    id: "content-feed",
    name: "Feed",
    description: "Cards that wrap to the width (4 → 2 → 1)",
    category: "content",
    scope: "content",
    slots: [
      {
        name: "main",
        required: true,
        description: "Card grid",
        ariaLabel: "Content",
        defaultStyle: {
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr 1fr",
          flex: "1",
          // (남는 높이를 채우는 main 의 하한은 모두 같다 — 아래에 놓인 것이 없어지면 이 값으로 돌아간다.)
          minHeight: EMPTY_SLOT_MIN_HEIGHT,
        },
        responsiveStyle: {
          tablet: { gridTemplateColumns: "1fr 1fr" },
          mobile: { gridTemplateColumns: "1fr" },
        },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "column",
      ...CONTENT_CONTAINER,
    },
  },

  "content-settings": {
    id: "content-settings",
    name: "Settings",
    description: "Item description column + input card, three rows",
    category: "content",
    scope: "content",
    slots: [
      contentSection(
        "label-1",
        "Label 1",
        gridCard("l1", [1, 2], [1, 2], LABEL_CELL),
      ),
      {
        name: "main",
        required: true,
        description: "Content",
        ariaLabel: "Content",
        defaultStyle: gridCard("main", [2, 3], [1, 2]),
      },
      contentSection(
        "label-2",
        "Label 2",
        gridCard("l2", [1, 2], [2, 3], LABEL_CELL),
      ),
      contentSection("input-2", "Input 2", gridCard("i2", [2, 3], [2, 3])),
      contentSection(
        "label-3",
        "Label 3",
        gridCard("l3", [1, 2], [3, 4], LABEL_CELL),
      ),
      contentSection(
        "input-3",
        "Input 3",
        gridCard("i3", [2, 3], [3, 4], { flex: "1" }),
      ),
    ],
    containerStyle: {
      display: "grid",
      gridTemplateAreas: `
        "l1 main"
        "l2 i2"
        "l3 i3"
      `,
      gridTemplateColumns: `${CONTENT_LABEL_WIDTH} 1fr`,
      gridTemplateRows: "auto auto 1fr",
      ...CONTENT_CONTAINER,
    },
    responsiveContainerStyle: STACK_ON_MOBILE,
  },

  "content-centered": {
    id: "content-centered",
    name: "Centered",
    description: "A narrow column in the middle",
    category: "content",
    scope: "content",
    slots: [
      {
        name: "main",
        required: true,
        description: "Content",
        ariaLabel: "Content",
        // (`display: block` — what tells Centered from Single in the applied mark; the card's flex is Single's.)
        defaultStyle: {
          ...CONTENT_CARD,
          display: "block",
          flex: "1",
          alignSelf: "center",
          width: CONTENT_NARROW_WIDTH,
          maxWidth: "100%",
        },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "column",
      ...CONTENT_CONTAINER,
    },
  },

  // ========== Navigation ==========
  // Apple HIG: split view 는 regular 폭 전용이고 compact 에서 성립하지 않는다.
  // tablet 은 사이드바를 좁히고, mobile 은 세로 스택 + 전폭으로 형태를 바꾼다.
  "sidebar-left": {
    id: "sidebar-left",
    name: "Left Sidebar",
    description: "Sidebar + Content",
    category: "navigation",
    scope: "frame",
    slots: [
      {
        name: "nav",
        required: false,
        description: "Left sidebar",
        defaultStyle: {
          width: "250px",
          flexShrink: 0,
          minHeight: EMPTY_SLOT_MIN_HEIGHT,
        },
        responsiveStyle: {
          tablet: { width: "200px" },
          mobile: { width: "100%" },
        },
      },
      {
        name: "main",
        required: true,
        description: "Main content",
        defaultStyle: FLEXIBLE_SLOT,
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "row",
      minHeight: "100vh",
    },
    responsiveContainerStyle: { mobile: { flexDirection: "column" } },
  },

  "sidebar-right": {
    id: "sidebar-right",
    name: "Right Sidebar",
    description: "Content + Sidebar",
    category: "navigation",
    scope: "content",
    slots: [
      {
        name: "main",
        required: true,
        description: "Main content",
        defaultStyle: FLEXIBLE_SLOT,
      },
      {
        name: "aside",
        required: false,
        description: "Right sidebar",
        defaultStyle: {
          width: "250px",
          flexShrink: 0,
          minHeight: EMPTY_SLOT_MIN_HEIGHT,
        },
        responsiveStyle: {
          tablet: { width: "200px" },
          mobile: { width: "100%" },
        },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "row",
      minHeight: "100vh",
    },
    responsiveContainerStyle: { mobile: { flexDirection: "column" } },
  },

  // ========== List-Detail ==========
  // M3 canonical layout. 목록은 고정폭, 상세는 유동. 좁아지면 두 pane 을 세로로 쌓는다.
  // (M3 는 compact 에서 pane 을 전환하지만 그건 런타임 상태라 정적 빌더의 등가물은 스택이다.)
  "list-detail": {
    id: "list-detail",
    name: "List-Detail",
    description: "List + Detail (M3 canonical)",
    category: "list",
    scope: "frame",
    slots: [
      {
        name: "section",
        required: true,
        description: "List pane (fixed width)",
        defaultStyle: {
          width: "320px",
          flexShrink: 0,
          minHeight: LIST_SLOT_MIN_HEIGHT,
        },
        responsiveStyle: {
          tablet: { width: "260px" },
          mobile: { width: "100%" },
        },
      },
      {
        name: "main",
        required: true,
        description: "Detail pane (flexible)",
        defaultStyle: FLEXIBLE_SLOT,
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "row",
      minHeight: "100vh",
    },
    responsiveContainerStyle: { mobile: { flexDirection: "column" } },
  },

  // ========== Feed ==========
  // M3 canonical layout. 카드 격자가 폭에 따라 열 수를 줄인다 (4 → 2 → 1).
  // 열 수를 바꾸는 건 **슬롯 자신의** 트랙이다 — feed 슬롯이 곧 grid 컨테이너다.
  feed: {
    id: "feed",
    name: "Feed",
    description: "Header + Card Grid (M3 canonical)",
    category: "feed",
    scope: "frame",
    slots: [
      {
        name: "header",
        required: false,
        description: "Top header band",
        defaultStyle: BAND_SLOT,
      },
      {
        name: "main",
        required: true,
        description: "Card grid",
        defaultStyle: {
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr 1fr",
          rowGap: 16,
          columnGap: 16,
          flex: "1",
          minHeight: EMPTY_SLOT_MIN_HEIGHT,
        },
        responsiveStyle: {
          tablet: { gridTemplateColumns: "1fr 1fr" },
          mobile: { gridTemplateColumns: "1fr" },
        },
      },
    ],
    containerStyle: {
      display: "flex",
      flexDirection: "column",
      minHeight: "100vh",
    },
  },

  // ========== Complex ==========
  // `complex-3col` 은 삭제됐다 — Holy Grail 과 컬럼 폭만 다른 동일 구조라 흡수한다.
  "holy-grail": {
    id: "holy-grail",
    name: "Holy Grail",
    description: "Header + (Sidebar + Content + Aside) + Footer",
    category: "complex",
    scope: "frame",
    // cols: 200px 1fr 200px (line 1~4) / rows: auto 1fr auto (line 1~4)
    // 고정폭 합 400 은 mobile 390 을 넘는다 → mobile 은 세로 스택으로 전환한다.
    slots: [
      {
        name: "header",
        required: false,
        defaultStyle: gridSlot("header", [1, 4], [1, 2], BAND_SLOT),
      },
      {
        name: "nav",
        required: false,
        defaultStyle: gridSlot("nav", [1, 2], [2, 3], BAND_SLOT),
      },
      {
        name: "main",
        required: true,
        defaultStyle: gridSlot("main", [2, 3], [2, 3], FLEXIBLE_SLOT),
      },
      {
        name: "aside",
        required: false,
        defaultStyle: gridSlot("aside", [3, 4], [2, 3], BAND_SLOT),
      },
      {
        name: "footer",
        required: false,
        defaultStyle: gridSlot("footer", [1, 4], [3, 4], BAND_SLOT),
      },
    ],
    containerStyle: {
      display: "grid",
      gridTemplateAreas: `
        "header header header"
        "nav main aside"
        "footer footer footer"
      `,
      gridTemplateColumns: "200px 1fr 200px",
      gridTemplateRows: "auto 1fr auto",
      minHeight: "100vh",
    },
    responsiveContainerStyle: {
      tablet: { gridTemplateColumns: "160px 1fr 160px" },
      ...STACK_ON_MOBILE,
    },
  },

  // ========== Dashboard ==========
  dashboard: {
    id: "dashboard",
    name: "Dashboard",
    description: "Left menu (full height) + Header + Main Content",
    category: "dashboard",
    scope: "frame",
    // shadcn sidebar layout (SidebarProvider > Sidebar + SidebarInset): the left menu runs the full
    // height, the header and main sit to its right.
    // cols: auto 1fr (line 1~3) — the left menu's own width sets the track, so a collapsed panel frees it
    // rows: auto 1fr (line 1~3)
    slots: [
      {
        name: "header",
        required: false,
        description: "Top header",
        // shadcn 의 SidebarTrigger 자리 — 누르면 왼쪽 메뉴 패널이 접히고 펴진다 (`wires`).
        content: [
          {
            key: "toggle",
            definitionId: BUTTON_ORIGIN_ID,
            ariaLabel: "Toggle sidebar",
            props: {
              label: "",
              icon: "panel-left",
              variant: "secondary",
              fillStyle: "outline",
            },
          },
          // sidebar-07 의 header: 트리거 옆 breadcrumb.
          { key: "breadcrumbs", definitionId: BREADCRUMBS_ORIGIN_ID },
        ],
        defaultStyle: gridSlot("header", [2, 3], [1, 2], {
          ...BAND_SLOT,
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: "12px",
        }),
      },
      {
        name: "nav",
        required: false,
        description: "Left menu",
        content: [{ key: "panel", definitionId: SIDE_NAV_PANEL_ORIGIN_ID }],
        // An empty slot keeps a droppable width; a collapsed panel (42) still frees the track.
        defaultStyle: gridSlot("nav", [1, 2], [1, 3], {
          ...BAND_SLOT,
          minWidth: COLLAPSED_PANEL_WIDTH,
        }),
      },
      {
        name: "main",
        required: true,
        description: "Dashboard content",
        defaultStyle: gridSlot("main", [2, 3], [2, 3], FLEXIBLE_SLOT),
      },
    ],
    wires: [
      {
        from: "header.toggle",
        trigger: "onPress",
        target: "nav.panel",
        capabilityId: "toggleCollapse",
      },
    ],
    containerStyle: {
      display: "grid",
      gridTemplateAreas: `
        "nav header"
        "nav main"
      `,
      gridTemplateColumns: "auto 1fr",
      gridTemplateRows: "auto 1fr",
      minHeight: "100vh",
    },
    responsiveContainerStyle: {
      ...STACK_ON_MOBILE,
    },
  },

  "dashboard-widgets": {
    id: "dashboard-widgets",
    name: "Widget Panel",
    description: "Header + Sidebar + Main + Widgets Panel",
    category: "dashboard",
    scope: "content",
    // cols: 200px 1fr 280px (line 1~4) / rows: auto 1fr (line 1~3)
    // 고정폭 합 480 이라 tablet(768) 에서도 콘텐츠가 288 로 눌린다 → tablet 에서 위젯을
    // 하단 전폭 행으로 내린다. 슬롯 line 을 옮기는 유일한 프리셋이며, 같은 breakpoint 에서
    // 컨테이너 트랙도 함께 바꾼다 (ADR-168 R8 — item placement 단독 변경은 엔진 full
    // rebuild 를 발동시키지 못해 조용히 무반영된다).
    slots: [
      {
        name: "header",
        required: false,
        defaultStyle: gridSlot("header", [1, 4], [1, 2], BAND_SLOT),
        responsiveStyle: { tablet: gridSlotLines([1, 3], [1, 2]) },
      },
      {
        name: "nav",
        required: false,
        defaultStyle: gridSlot("nav", [1, 2], [2, 3], BAND_SLOT),
      },
      {
        name: "main",
        required: true,
        defaultStyle: gridSlot("main", [2, 3], [2, 3], FLEXIBLE_SLOT),
      },
      {
        name: "aside",
        required: false,
        defaultStyle: gridSlot("aside", [3, 4], [2, 3], BAND_SLOT),
        responsiveStyle: { tablet: gridSlotLines([1, 3], [3, 4]) },
      },
    ],
    containerStyle: {
      display: "grid",
      gridTemplateAreas: `
        "header header header"
        "nav main aside"
      `,
      gridTemplateColumns: "200px 1fr 280px",
      gridTemplateRows: "auto 1fr",
      minHeight: "100vh",
    },
    responsiveContainerStyle: {
      tablet: {
        gridTemplateAreas: `
        "header header"
        "nav main"
        "aside aside"
      `,
        gridTemplateColumns: "200px 1fr",
        gridTemplateRows: "auto 1fr auto",
      },
      ...STACK_ON_MOBILE,
    },
  },
};

/**
 * 카테고리별 메타데이터.
 *
 * `Record<PresetCategory, …>` 라 union 에 값을 추가하면 여기 선언 누락이 컴파일 에러가 된다.
 * 패널의 그룹 목록과 아이콘도 이 맵에서 파생하므로(ADR-168 P-4/P-5), 카테고리 추가 시 손댈
 * 곳은 union 과 이 맵 한 쌍뿐이다.
 */
export const PRESET_CATEGORIES: Record<PresetCategory, PresetCategoryMeta> = {
  appframe: { label: "App frame", icon: "PanelsTopLeft" },
  content: { label: "Content area", icon: "LayoutPanelTop" },
  navigation: { label: "Navigation", icon: "Columns2" },
  list: { label: "List", icon: "List" },
  feed: { label: "Feed", icon: "Rows3" },
  complex: { label: "Complex", icon: "LayoutGrid" },
  dashboard: { label: "Dashboard", icon: "LayoutDashboard" },
};

/**
 * 프리셋 표시 순서
 */
export const PRESET_ORDER: string[] = [
  "app-header",
  "app-shell",
  "app-shell-end",
  "app-shell-sub",
  "content-single",
  "content-index",
  "content-dashboard",
  "content-supporting",
  "content-list-detail",
  "content-feed",
  "content-settings",
  "content-centered",
  "sidebar-left",
  "sidebar-right",
  "list-detail",
  "feed",
  "holy-grail",
  "dashboard",
  "dashboard-widgets",
];

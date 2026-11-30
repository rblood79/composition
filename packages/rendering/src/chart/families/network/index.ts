/**
 * ADR-306 Phase 5 — network family (breakdown §2.2 #33 ~ #36): treemap · sunburst · sankey · chord — 행이
 * 계층 경로 · 흐름 관계를 만드는 종류. chunk 하나 (`registry.ts` 의 `import("./network")`). bubble (원 채우기 —
 * 2026-12-01) 도 여기 — 배치가 d3-hierarchy 의 pack 이다.
 *
 * 계층 합 · 노드 값 · 마디 합은 원본 행 전체로 낸다 (`categoryContext(…, capRows = false)`) — 그리는
 * 칸 · 조각만 1px 미만이면 빼고 진단한다.
 *
 * 표본 행은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/spec/samples.ts`) 의 것을 그대로 쓴다 (sankey 의 두
 * 「Drop-off」 는 ztd 가 끝 공백으로 갈랐다 — 여기서는 이름으로 가른다).
 */
import { chartFrame } from "../../frame";
import {
  CHART_INVALID_SETTINGS_TEXT,
  chartEmptyScene,
} from "../../sceneStates";
import type { ChartProps, ChartRow, FamilyChartType } from "../../types";
import { categoryContext, type CategoryContext } from "../category/common";
import type { ChartFamily } from "../types";
import { bubbleScene } from "./bubble";
import { vennScene } from "./venn";
import { wordCloudScene } from "./wordCloud";
import { chordScene, sankeyScene } from "./links";
import { sunburstScene, treemapScene } from "./tree";
import { withRowPolicy } from "../rowPolicy";

export const NETWORK_TYPES = [
  "treemap",
  "sunburst",
  "sankey",
  "chord",
  "bubble",
  "venn",
  "wordCloud",
] as const;
type NetworkType = (typeof NETWORK_TYPES)[number];
const isNetwork = (type: FamilyChartType): type is NetworkType =>
  (NETWORK_TYPES as readonly string[]).includes(type);

const SCENES: Record<
  NetworkType,
  (ctx: CategoryContext) => ReturnType<typeof treemapScene>
> = {
  treemap: treemapScene,
  sunburst: sunburstScene,
  sankey: sankeyScene,
  chord: chordScene,
  bubble: bubbleScene,
  venn: vennScene,
  wordCloud: wordCloudScene,
};

const SAMPLES: Record<NetworkType, () => ChartRow[]> = {
  // 상품군 › 상품 매출 비중.
  treemap: () => [
    { category: "Running shoes", product: "Cushion Run", share: 22 },
    { category: "Running shoes", product: "Race X", share: 14 },
    { category: "Running shoes", product: "Daily Run", share: 10 },
    { category: "Outdoor", product: "Trail", share: 14 },
    { category: "Outdoor", product: "Hiking boots", share: 10 },
    { category: "Apparel", product: "Jacket", share: 11 },
    { category: "Apparel", product: "T-shirt", share: 7 },
    { category: "Gear", product: "Socks", share: 7 },
    { category: "Gear", product: "Insoles", share: 5 },
  ],
  // 광고 채널 › 캠페인 지출.
  sunburst: () => [
    { channel: "Search", campaign: "Brand", spend: 18 },
    { channel: "Search", campaign: "Generic", spend: 30 },
    { channel: "PMax", campaign: "All products", spend: 25 },
    { channel: "PMax", campaign: "Bestsellers", spend: 12 },
    { channel: "YouTube", campaign: "Remarketing", spend: 9 },
    { channel: "YouTube", campaign: "New users", spend: 6 },
  ],
  // 유입 → 페이지 → 장바구니 → 구매.
  sankey: () => [
    { source: "Search", target: "Product page", value: 4200 },
    { source: "Social", target: "Product page", value: 2600 },
    { source: "Social", target: "Promo page", value: 1400 },
    { source: "Direct", target: "Product page", value: 1800 },
    { source: "Direct", target: "Promo page", value: 600 },
    { source: "Product page", target: "Cart", value: 3900 },
    { source: "Product page", target: "Drop-off", value: 4700 },
    { source: "Promo page", target: "Cart", value: 900 },
    { source: "Promo page", target: "Drop-off", value: 1100 },
    { source: "Cart", target: "Purchase", value: 2900 },
    { source: "Cart", target: "Cart drop-off", value: 1900 },
  ],
  // 팀 사이 요청 수.
  chord: () => [
    { from: "Design", to: "Engineering", value: 42 },
    { from: "Engineering", to: "Design", value: 28 },
    { from: "Product", to: "Design", value: 36 },
    { from: "Product", to: "Engineering", value: 54 },
    { from: "Engineering", to: "Product", value: 22 },
    { from: "Marketing", to: "Product", value: 31 },
    { from: "Marketing", to: "Design", value: 26 },
    { from: "Design", to: "Marketing", value: 12 },
    { from: "Data", to: "Product", value: 18 },
    { from: "Data", to: "Marketing", value: 24 },
    { from: "Engineering", to: "Data", value: 16 },
    { from: "Product", to: "Marketing", value: 14 },
  ],
  // 국가별 방문자 (reaviz `BubbleChart` story 의 항목 수 · 크기 차이).
  bubble: () => [
    { country: "United States", visitors: 4800 },
    { country: "Germany", visitors: 2900 },
    { country: "Japan", visitors: 2400 },
    { country: "Brazil", visitors: 1700 },
    { country: "India", visitors: 1500 },
    { country: "France", visitors: 1100 },
    { country: "Korea", visitors: 900 },
    { country: "Canada", visitors: 700 },
    { country: "Spain", visitors: 450 },
    { country: "Mexico", visitors: 300 },
  ],
  // 서비스를 함께 쓰는 고객 (reaviz `VennDiagram` story — 세 집합 · 교집합).
  venn: () => [
    { sets: "Email", users: 120 },
    { sets: "Chat", users: 90 },
    { sets: "Phone", users: 60 },
    { sets: "Email|Chat", users: 35 },
    { sets: "Email|Phone", users: 20 },
    { sets: "Chat|Phone", users: 15 },
    { sets: "Email|Chat|Phone", users: 8 },
  ],
  // 리뷰에 나온 낱말 (reaviz `WordCloud` story — 낱말 · 횟수).
  wordCloud: () =>
    [
      ["Fast", 92],
      ["Reliable", 78],
      ["Easy", 71],
      ["Design", 64],
      ["Support", 58],
      ["Price", 51],
      ["Battery", 47],
      ["Screen", 42],
      ["Quality", 39],
      ["Shipping", 33],
      ["Camera", 30],
      ["Sound", 26],
      ["Setup", 22],
      ["Light", 19],
      ["Warranty", 16],
      ["Colors", 14],
      ["Size", 12],
      ["Updates", 10],
    ].map(([word, mentions]) => ({ word, mentions })),
};

const SAMPLE_PROPS: Record<NetworkType, Partial<ChartProps>> = {
  treemap: { pathFields: ["category", "product"], metric: "share" },
  sunburst: {
    pathFields: ["channel", "campaign"],
    metric: "spend",
  },
  sankey: { sourceField: "source", targetField: "target", metric: "value" },
  chord: { sourceField: "from", targetField: "to", metric: "value" },
  bubble: { dimension: "country", metric: "visitors" },
  venn: { dimension: "sets", metric: "users" },
  wordCloud: { dimension: "word", metric: "mentions" },
};

export const networkFamily: ChartFamily = {
  id: "network",
  buildScene: withRowPolicy((props, rows, size, metrics) => {
    const type = props.chartType as FamilyChartType;
    if (!isNetwork(type)) {
      const frame = chartFrame(size, metrics);
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        [
          {
            code: "chartType.unsupported",
            severity: "error",
            message: `network family does not draw ${String(props.chartType)}`,
            value: String(props.chartType),
          },
        ],
      );
    }
    return SCENES[type](categoryContext(props, rows, size, metrics, false));
  }),
  sample(type) {
    return isNetwork(type) ? SAMPLES[type]() : [];
  },
  sampleProps(type) {
    return isNetwork(type) ? { ...SAMPLE_PROPS[type] } : {};
  },
};

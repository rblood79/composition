/** graph family 의 새 차트 표본 (ADR-352 Phase 6) — Builder 만 읽는다 (Publish 빌드는 `noSamples.ts`). */
import type { ChartProps, ChartRow, FamilyChartType } from "../types";
import { familySamples } from "./samples";

/** 항공기 구성 — [부품, 상위 부품, 계통, 정비 주기 (시간)]. */
const PARTS: readonly [string, string, string, number][] = [
  ["Aircraft", "", "Aircraft", 0],
  ["Engine", "Aircraft", "Propulsion", 600],
  ["Fan module", "Engine", "Propulsion", 1200],
  ["Combustor", "Engine", "Propulsion", 900],
  ["Turbine", "Engine", "Propulsion", 800],
  ["Avionics", "Aircraft", "Avionics", 1000],
  ["Radar", "Avionics", "Avionics", 750],
  ["Mission computer", "Avionics", "Avionics", 2000],
  ["Radio", "Avionics", "Avionics", 1500],
  ["Landing gear", "Aircraft", "Structure", 500],
  ["Main strut", "Landing gear", "Structure", 1000],
  ["Brakes", "Landing gear", "Structure", 250],
  ["Hydraulics", "Aircraft", "Hydraulics", 700],
  ["Pump", "Hydraulics", "Hydraulics", 900],
  ["Actuators", "Hydraulics", "Hydraulics", 650],
];

/** 기지 · 정비창 사이의 월간 부품 이동 — [출발, 도착, 건수]. */
const SUPPLY: readonly [string, string, number][] = [
  ["Central depot", "Base A", 42],
  ["Central depot", "Base B", 36],
  ["Central depot", "Base C", 28],
  ["Central depot", "Engine shop", 31],
  ["Central depot", "Avionics shop", 24],
  ["Engine shop", "Base A", 18],
  ["Engine shop", "Base D", 14],
  ["Avionics shop", "Base B", 16],
  ["Avionics shop", "Base C", 11],
  ["Base A", "Base D", 9],
  ["Base B", "Base E", 12],
  ["Base C", "Base F", 8],
  ["Base D", "Engine shop", 10],
  ["Base E", "Avionics shop", 7],
  ["Base F", "Central depot", 6],
];
const groupOf = (name: string) =>
  name.startsWith("Base") ? "Base" : name.endsWith("shop") ? "Shop" : "Depot";

const ROWS: Partial<Record<FamilyChartType, () => ChartRow[]>> = {
  nodeTree: () =>
    PARTS.map(([part, parent, system, hours]) => ({
      part,
      parent,
      system,
      hours,
    })),
  nodeLink: () =>
    SUPPLY.map(([from, to, parts]) => ({
      from,
      to,
      parts,
      fromGroup: groupOf(from),
      toGroup: groupOf(to),
    })),
};

const PROPS: Partial<Record<FamilyChartType, Partial<ChartProps>>> = {
  nodeTree: {
    targetField: "part",
    sourceField: "parent",
    color: "system",
    metric: "hours",
  },
  nodeLink: {
    sourceField: "from",
    targetField: "to",
    metric: "parts",
    color: "fromGroup",
    kindField: "toGroup",
  },
};

export const SAMPLES = familySamples(ROWS, PROPS);

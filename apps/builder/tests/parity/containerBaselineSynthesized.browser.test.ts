import { beforeAll, describe, expect, it } from "vitest";

import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";

import {
  diffCase,
  domLeg,
  engineLeg,
  type CaseNode,
  type ParityCase,
  type StyleRecord,
} from "./harness";

/**
 * flex · grid 컨테이너 baseline = 첫 item (CSS-FLEXBOX-1 §8.5) — 글자가 없는 item (아이콘) 이면
 * 그 item 의 border-box 아래 모서리로 합성한다. 종전 엔진은 원천 없는 item 을 건너뛰어
 * 아이콘 버튼의 baseline 이 상자 바닥이 됐고, 뒤 내용이 Canvas 에서만 6px 내려갔다.
 *
 * 각 case = inline 상자 (26 × 26) 옆에 40px inline-block — 줄 baseline 이 40 이라 상자의
 * y 가 곧 `40 − 상자 baseline` 이다.
 */

const n = (label: string, style: StyleRecord, children?: number[]): CaseNode =>
  ({ label, style, children }) as CaseNode;

const icon = (extra: StyleRecord = {}): CaseNode =>
  n("icon", { width: "14px", height: "14px", ...extra });

function inline(name: string, box: StyleRecord, items: CaseNode[]): ParityCase {
  const indices = items.map((_, i) => i);
  return {
    name,
    availW: 400,
    availH: -1,
    nodes: [
      ...items,
      n("box", { width: "26px", height: "26px", ...box }, indices),
      n("tall", { display: "inline-block", width: "10px", height: "40px" }),
      n("root", { display: "block", width: "400px" }, [
        items.length,
        items.length + 1,
      ]),
    ],
  };
}

const FLEX = { display: "inline-flex", alignItems: "center" };

const CASES: ParityCase[] = [
  inline("아이콘 하나", FLEX, [icon()]),
  inline("margin-bottom 은 baseline 에 들지 않는다", FLEX, [
    icon({ marginBottom: "4px" }),
  ]),
  inline("첫 item 이 기준 (작은 것 → 큰 것)", FLEX, [
    icon({ height: "8px" }),
    icon({ height: "20px" }),
  ]),
  inline(
    "column — 위 item",
    { display: "inline-flex", flexDirection: "column" },
    [icon({ height: "8px" }), icon()],
  ),
  inline(
    "row-reverse — 왼쪽 끝 item",
    {
      ...FLEX,
      flexDirection: "row-reverse",
    },
    [icon({ height: "20px" }), icon({ height: "8px" })],
  ),
  inline(
    "grid 첫 item",
    {
      display: "inline-grid",
      gridTemplateColumns: ["13px", "13px"],
      alignContent: "center",
      alignItems: "center",
    },
    [icon({ width: "13px" }), icon({ width: "13px", height: "20px" })],
  ),
];

describe("flex · grid 컨테이너 baseline 합성", () => {
  beforeAll(async () => {
    await initEngineWasm();
  });

  it.each(CASES.map((c) => [c.name, c] as const))(
    "engine leg — %s",
    (_name, c) => {
      const bad = diffCase(
        c.nodes,
        domLeg(c.nodes, c.availW),
        engineLeg(c.nodes, c.availW, c.availH),
      );
      expect(bad, bad.join("\n")).toEqual([]);
    },
  );
});

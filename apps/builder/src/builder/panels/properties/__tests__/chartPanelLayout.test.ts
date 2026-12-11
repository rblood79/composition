import { describe, expect, it } from "vitest";
import { getPrimitiveBinding } from "@composition/shared";
import {
  CHART_PANEL_GROUP_KEYS,
  CHART_PANEL_SECTIONS,
  chartPanelGroupOf,
} from "../chartPanelLayout";

/**
 * 차트 속성 패널 7묶음 (사용자 승인 2026-12-11) — Chart binding 의 모든 칸이 묶음 하나에만 속한다.
 * 새 옵션을 binding 에 더하면 여기서 실패한다: 묶음을 정해야 패널의 자리가 생긴다.
 */
const accepts = Object.keys(getPrimitiveBinding("Chart")!.props.accepts);

describe("chartPanelLayout", () => {
  it("7묶음의 순서", () => {
    expect(CHART_PANEL_SECTIONS.map((section) => section.title)).toEqual([
      "Chart",
      "Data",
      "Labels & Legend",
      "Axis & Grid",
      "Color & Effects",
      "Reference & Annotations",
      "Behavior",
    ]);
  });

  it("binding 의 모든 칸이 묶음 하나에만 있다", () => {
    const listed = Object.values(CHART_PANEL_GROUP_KEYS).flat();
    const twice = listed.filter((key, i) => listed.indexOf(key) !== i);
    expect(twice).toEqual([]);
    expect(accepts.filter((key) => !chartPanelGroupOf(key))).toEqual([]);
  });

  it("묶음 표에 binding 에 없는 칸이 없다", () => {
    const listed = Object.values(CHART_PANEL_GROUP_KEYS).flat();
    expect(listed.filter((key) => !accepts.includes(key))).toEqual([]);
  });
});

/**
 * ADR-352 — scene path 의 끝 모양 (`PathMark.strokeCap`) 을 DOM 도 읽는다. 누적 막대의 값 끝 선은 `butt` 라 레이어
 * 화면 (scene path) 이 Canvas · 막대 host 와 같은 평평한 끝을 그린다.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Mark } from "@composition/rendering";
import { renderMark } from "../svgDecorations";

const line = (strokeCap?: "butt"): Mark => ({
  kind: "path",
  d: "M 0 1 L 10 1",
  bbox: { x: 0, y: 0, w: 10, h: 2 },
  strokeSeries: 0,
  strokeWidth: 3,
  ...(strokeCap ? { strokeCap } : {}),
});

const markup = (mark: Mark) =>
  renderToStaticMarkup(<svg>{renderMark(mark, "m")}</svg>);

describe("ADR-352 scene path 의 끝 모양", () => {
  it("표식이 정하면 그 끝, 아니면 round", () => {
    expect(markup(line("butt"))).toContain('stroke-linecap="butt"');
    expect(markup(line())).toContain('stroke-linecap="round"');
  });
});

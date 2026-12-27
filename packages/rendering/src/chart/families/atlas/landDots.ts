/**
 * ADR-352 Phase 6 — 육지의 육각 점 격자 (choropleth `landDots`). 격자는 땅 (원시 좌표) 에 붙어 있어 확대하면 같은 점이
 * 커질 뿐 다시 나뉘지 않는다. 점마다 그 가운데가 든 나라에 속한다. 점을 하나도 받지 못한 작은 나라는 가장 가까운 자리에 제
 * 점 하나를 둔다. 투영마다 한 번 만든다.
 */
import { circlePath } from "../../marks/dots";
import type { MapProjection } from "../geo/projection";
import { screenOf, type Drawn, type FlatView } from "./flat";
import { flatCountries } from "./world";

/** 세계의 폭에 놓는 점의 수. */
const COLUMNS = 120;
const DOT = 0.36;

interface Lattice {
  gap: number;
  /** 나라 자리 → [x, y, …]. */
  dots: ReadonlyMap<number, readonly number[]>;
}
const cache = new Map<MapProjection, Lattice>();

function latticeOf(projection: MapProjection): Lattice {
  const hit = cache.get(projection);
  if (hit) return hit;
  const countries = flatCountries(projection);
  const half = Math.max(...countries.map((c) => c.box.x1));
  const gap = (half * 2) / COLUMNS;
  const row = (gap * Math.sqrt(3)) / 2;
  const dots = new Map<number, readonly number[]>();
  for (const { index, rings, box } of countries) {
    const own: number[] = [];
    for (let j = Math.ceil(box.y0 / row); j * row <= box.y1; j++) {
      const y = j * row;
      const shift = j % 2 ? gap / 2 : 0;
      // 그 줄이 나라의 변을 지나는 자리 — 홀수 번째와 짝수 번째 사이가 땅이다 (구멍 포함).
      const cuts: number[] = [];
      for (const ring of rings)
        for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) {
          const y0 = ring[k + 1]!;
          const y1 = ring[i + 1]!;
          if (y0 > y !== y1 > y)
            cuts.push(
              ring[k]! + ((y - y0) / (y1 - y0)) * (ring[i]! - ring[k]!),
            );
        }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2)
        for (
          let i = Math.ceil((cuts[c]! - shift) / gap);
          i * gap + shift < cuts[c + 1]!;
          i++
        )
          own.push(i * gap + shift, y);
    }
    if (own.length === 0) {
      const j = Math.round((box.y0 + box.y1) / 2 / row);
      const shift = j % 2 ? gap / 2 : 0;
      own.push(
        Math.round(((box.x0 + box.x1) / 2 - shift) / gap) * gap + shift,
        j * row,
      );
    }
    dots.set(index, own);
  }
  const lattice = { gap, dots };
  cache.set(projection, lattice);
  return lattice;
}

export function countryDots(view: FlatView, index: number): Drawn | null {
  const { gap, dots } = latticeOf(view.projection);
  const { window: w, plot } = view;
  const r = gap * view.k * DOT;
  const own = dots.get(index) ?? [];
  let d = "";
  for (let i = 0; i < own.length; i += 2) {
    const px = own[i]!;
    const py = own[i + 1]!;
    if (px < w.x0 || px > w.x1 || py < w.y0 || py > w.y1) continue;
    const [x, y] = screenOf(view, px, py);
    // (그림 영역의 가장자리에 걸친 점은 두지 않는다 — 자르지 않아도 되게.)
    if (
      x - r < plot.x ||
      x + r > plot.x + plot.w ||
      y - r < plot.y ||
      y + r > plot.y + plot.h
    )
      continue;
    d += circlePath(x, y, r);
  }
  return d === "" ? null : { d, bbox: { ...plot } };
}

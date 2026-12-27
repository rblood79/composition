/**
 * ADR-352 Phase 6 — 두 지점 사이의 대권 (route map). 구 위의 가장 짧은 길을 화면 오차 0.4 px 안쪽으로 표본화하고, 날짜변경선을
 * 넘으면 그 선에서 두 조각으로 나눈다.
 *
 * 대척점 (정확히 반대편) 은 가장 짧은 길이 무수히 많다. 출발점에서 정동쪽으로 떠나는 길로 정한다 — 적도의 0° → 180° 는 적도를
 * 따라 동쪽으로 가고, 극을 지나지 않는다. 그 근처 (반대편에서 0.001° 안쪽) 도 같은 길이다.
 */
import type { LonLat } from "./flat";

export type Vector = readonly [number, number, number];

const RAD = Math.PI / 180;

/** x = 경도 0°, y = 경도 90°, z = 북극. */
export function vectorOf([lon, lat]: LonLat): Vector {
  const c = Math.cos(lat * RAD);
  return [
    c * Math.cos(lon * RAD),
    c * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
  ];
}
const lonLatOf = ([x, y, z]: Vector): LonLat => [
  Math.atan2(y, x) / RAD,
  Math.asin(Math.max(-1, Math.min(1, z))) / RAD,
];

/** 가장 긴 조각의 각도와 더 나누는 깊이. */
const STEP = 6 * RAD;
const DEPTH = 7;
const ERROR = 0.4;

export function greatCircleRuns(
  from: LonLat,
  to: LonLat,
  place: (lon: number, lat: number) => readonly [number, number],
): [number, number][][] {
  const a = vectorOf(from);
  const b = vectorOf(to);
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // 출발점에서 도착점을 향하는 단위 접선.
  let tangent: Vector = [
    b[0] - dot * a[0],
    b[1] - dot * a[1],
    b[2] - dot * a[2],
  ];
  let size = Math.hypot(...tangent);
  if (dot < 0 && size < 1.75e-5) {
    tangent = [-Math.sin(from[0] * RAD), Math.cos(from[0] * RAD), 0];
    size = 1;
  }
  const angle = Math.atan2(
    Math.hypot(
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ),
    dot,
  );
  if (size === 0 || angle < 1e-9) return [];
  const at = (t: number): Vector => {
    const c = Math.cos(t);
    const s = Math.sin(t) / size;
    return [
      a[0] * c + tangent[0] * s,
      a[1] * c + tangent[1] * s,
      a[2] * c + tangent[2] * s,
    ];
  };

  // 날짜변경선 (y = 0, x < 0) 을 넘는 자리 — 대권은 그 면을 반 바퀴에 한 번 지난다.
  const cut = (() => {
    const t = Math.atan2(-a[1], tangent[1] / size);
    const crossing = ((t % Math.PI) + Math.PI) % Math.PI;
    return crossing > 1e-9 &&
      crossing < angle - 1e-9 &&
      Math.abs(tangent[1]) + Math.abs(a[1]) > 1e-12 &&
      at(crossing)[0] < 0
      ? crossing
      : null;
  })();

  const run = (t0: number, t1: number, first: LonLat, last: LonLat) => {
    // (조각 안에서는 부호가 바뀌지 않는다 — ±180° 에 선 점만 조각의 쪽으로 맞춘다.)
    const edge = at((t0 + t1) / 2)[1] >= 0 ? 180 : -180;
    const own = ([lon, lat]: LonLat): LonLat => [
      Math.abs(lon) > 180 - 1e-9 ? edge : lon,
      lat,
    ];
    const inside = (t: number) => own(lonLatOf(at(t)));
    const out: [number, number][] = [];
    const refine = (
      s0: number,
      p0: readonly [number, number],
      s1: number,
      p1: readonly [number, number],
      depth: number,
    ) => {
      const mid = (s0 + s1) / 2;
      const p = place(...inside(mid));
      const off = Math.hypot(
        p[0] - (p0[0] + p1[0]) / 2,
        p[1] - (p0[1] + p1[1]) / 2,
      );
      // (이 조각에 남는 오차는 가운데의 어긋남보다 작다.)
      if (depth === 0 || off <= ERROR) out.push([...p1]);
      else {
        refine(s0, p0, mid, p, depth - 1);
        refine(mid, p, s1, p1, depth - 1);
      }
    };
    const n = Math.max(1, Math.ceil((t1 - t0) / STEP));
    let s0 = t0;
    let p0 = place(...own(first));
    out.push([...p0]);
    for (let i = 1; i <= n; i++) {
      const s1 = t0 + ((t1 - t0) * i) / n;
      const p1 = place(...(i === n ? own(last) : inside(s1)));
      refine(s0, p0, s1, p1, DEPTH);
      s0 = s1;
      p0 = p1;
    }
    return out;
  };
  if (cut === null) return [run(0, angle, from, to)];
  const latitude = lonLatOf(at(cut))[1];
  const east = at(cut / 2)[1] >= 0;
  return [
    run(0, cut, from, [east ? 180 : -180, latitude]),
    run(cut, angle, [east ? -180 : 180, latitude], to),
  ];
}

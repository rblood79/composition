/**
 * d3-shape `arc` (3.2.0 `src/arc.js` — 틈 `padAngle` · `padRadius` · 모서리 `cornerRadius`) 와 d3-path (3.1.0
 * `src/path.js` — `arc` 를 SVG `A` 로) 를 옮긴 것. reaviz `PieArcSeries` 가 조각을 이 함수로 그린다 (3단계 D4a — `padRadius`).
 * 차트 런타임은 d3 를 import 하지 않는다 (ADR-216 HC3) — 대조는 테스트가 d3-shape 로 한다 (`reavizD4a.test.ts`).
 *
 * 각도는 d3 규약 (12 시 = 0, 시계 방향, 라디안) — 우리 pie 각도 (12 시 = 0°, 시계 방향) 와 같은 방향이다. 좌표는 소수 둘째
 * 자리 (`r2`).
 */
import { r2 } from "../scales";

const EPS = 1e-12;
const PATH_EPS = 1e-6;
const TAU = 2 * Math.PI;
const HALF_PI = Math.PI / 2;
/** d3-shape `math.js` — 범위 밖 값을 끝으로 자른다 (틈이 조각보다 넓을 때 NaN 대신 반 바퀴). */
const asin = (x: number) =>
  x >= 1 ? HALF_PI : x <= -1 ? -HALF_PI : Math.asin(x);
const acos = (x: number) => (x > 1 ? 0 : x < -1 ? Math.PI : Math.acos(x));

/** d3-path 의 moveTo · lineTo · arc · closePath — 중심만큼 옮겨 적는다. */
class PathWriter {
  private parts: string[] = [];
  private x0: number | null = null;
  private y0: number | null = null;
  private x1: number | null = null;
  private y1: number | null = null;

  constructor(
    private readonly dx: number,
    private readonly dy: number,
  ) {}

  private pt(x: number, y: number): string {
    return `${r2(x + this.dx)} ${r2(y + this.dy)}`;
  }

  moveTo(x: number, y: number): void {
    this.x0 = this.x1 = x;
    this.y0 = this.y1 = y;
    this.parts.push(`M ${this.pt(x, y)}`);
  }

  lineTo(x: number, y: number): void {
    this.x1 = x;
    this.y1 = y;
    this.parts.push(`L ${this.pt(x, y)}`);
  }

  closePath(): void {
    if (this.x1 !== null) {
      this.x1 = this.x0;
      this.y1 = this.y0;
      this.parts.push("Z");
    }
  }

  arc(
    x: number,
    y: number,
    r: number,
    a0: number,
    a1: number,
    ccw: boolean,
  ): void {
    const dx = r * Math.cos(a0);
    const dy = r * Math.sin(a0);
    const x0 = x + dx;
    const y0 = y + dy;
    const cw = ccw ? 0 : 1;
    let da = ccw ? a0 - a1 : a1 - a0;
    if (this.x1 === null) this.moveTo(x0, y0);
    else if (
      Math.abs(this.x1 - x0) > PATH_EPS ||
      Math.abs((this.y1 as number) - y0) > PATH_EPS
    )
      this.lineTo(x0, y0);
    if (!r) return;
    if (da < 0) da = (da % TAU) + TAU;
    const rr = r2(r);
    if (da > TAU - PATH_EPS) {
      this.parts.push(`A ${rr} ${rr} 0 1 ${cw} ${this.pt(x - dx, y - dy)}`);
      this.parts.push(`A ${rr} ${rr} 0 1 ${cw} ${this.pt(x0, y0)}`);
      this.x1 = x0;
      this.y1 = y0;
    } else if (da > PATH_EPS) {
      const ex = x + r * Math.cos(a1);
      const ey = y + r * Math.sin(a1);
      this.parts.push(
        `A ${rr} ${rr} 0 ${da >= Math.PI ? 1 : 0} ${cw} ${this.pt(ex, ey)}`,
      );
      this.x1 = ex;
      this.y1 = ey;
    }
  }

  toString(): string {
    return this.parts.join(" ");
  }
}

function intersect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
): [number, number] | undefined {
  const x10 = x1 - x0;
  const y10 = y1 - y0;
  const x32 = x3 - x2;
  const y32 = y3 - y2;
  let t = y32 * x10 - x32 * y10;
  if (t * t < EPS) return undefined;
  t = (x32 * (y0 - y2) - y32 * (x0 - x2)) / t;
  return [x0 + t * x10, y0 + t * y10];
}

function cornerTangents(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r1: number,
  rc: number,
  cw: boolean,
) {
  const x01 = x0 - x1;
  const y01 = y0 - y1;
  const lo = (cw ? rc : -rc) / Math.sqrt(x01 * x01 + y01 * y01);
  const ox = lo * y01;
  const oy = -lo * x01;
  const x11 = x0 + ox;
  const y11 = y0 + oy;
  const x10 = x1 + ox;
  const y10 = y1 + oy;
  const x00 = (x11 + x10) / 2;
  const y00 = (y11 + y10) / 2;
  const dx = x10 - x11;
  const dy = y10 - y11;
  const d2 = dx * dx + dy * dy;
  const r = r1 - rc;
  const D = x11 * y10 - x10 * y11;
  const d = (dy < 0 ? -1 : 1) * Math.sqrt(Math.max(0, r * r * d2 - D * D));
  let cx0 = (D * dy - dx * d) / d2;
  let cy0 = (-D * dx - dy * d) / d2;
  const cx1 = (D * dy + dx * d) / d2;
  const cy1 = (-D * dx + dy * d) / d2;
  const dx0 = cx0 - x00;
  const dy0 = cy0 - y00;
  const dx1 = cx1 - x00;
  const dy1 = cy1 - y00;
  if (dx0 * dx0 + dy0 * dy0 > dx1 * dx1 + dy1 * dy1) {
    cx0 = cx1;
    cy0 = cy1;
  }
  return {
    cx: cx0,
    cy: cy0,
    x01: -ox,
    y01: -oy,
    x11: cx0 * (r1 / r - 1),
    y11: cy0 * (r1 / r - 1),
  };
}

export interface D3ArcInput {
  cx: number;
  cy: number;
  innerRadius: number;
  outerRadius: number;
  /** 라디안 — 12 시 = 0, 시계 방향. */
  startAngle: number;
  endAngle: number;
  padAngle?: number;
  /** 0 이면 틈 없음 (d3 `padRadius(0)`), undefined 면 d3 기본 √(r0² + r1²). */
  padRadius?: number;
  cornerRadius?: number;
}

/** d3-shape `arc()` 와 같은 path (좌표 소수 둘째 자리 · 공백 구분). */
export function d3ArcPath(input: D3ArcInput): string {
  const { cx, cy } = input;
  const out = new PathWriter(cx, cy);
  let r0 = input.innerRadius;
  let r1 = input.outerRadius;
  const a0 = input.startAngle - HALF_PI;
  const a1 = input.endAngle - HALF_PI;
  const da = Math.abs(a1 - a0);
  const cw = a1 > a0;
  if (r1 < r0) [r0, r1] = [r1, r0];
  if (!(r1 > EPS)) out.moveTo(0, 0);
  else if (da > TAU - EPS) {
    out.moveTo(r1 * Math.cos(a0), r1 * Math.sin(a0));
    out.arc(0, 0, r1, a0, a1, !cw);
    if (r0 > EPS) {
      out.moveTo(r0 * Math.cos(a1), r0 * Math.sin(a1));
      out.arc(0, 0, r0, a1, a0, cw);
    }
  } else {
    let a01 = a0;
    let a11 = a1;
    let a00 = a0;
    let a10 = a1;
    let da0 = da;
    let da1 = da;
    const ap = (input.padAngle ?? 0) / 2;
    const rp =
      ap > EPS
        ? input.padRadius !== undefined
          ? input.padRadius
          : Math.sqrt(r0 * r0 + r1 * r1)
        : 0;
    const rc = Math.min(Math.abs(r1 - r0) / 2, input.cornerRadius ?? 0);
    let rc0 = rc;
    let rc1 = rc;
    if (rp > EPS) {
      let p0 = asin((rp / r0) * Math.sin(ap));
      let p1 = asin((rp / r1) * Math.sin(ap));
      if ((da0 -= p0 * 2) > EPS) {
        p0 *= cw ? 1 : -1;
        a00 += p0;
        a10 -= p0;
      } else {
        da0 = 0;
        a00 = a10 = (a0 + a1) / 2;
      }
      if ((da1 -= p1 * 2) > EPS) {
        p1 *= cw ? 1 : -1;
        a01 += p1;
        a11 -= p1;
      } else {
        da1 = 0;
        a01 = a11 = (a0 + a1) / 2;
      }
    }
    const x01 = r1 * Math.cos(a01);
    const y01 = r1 * Math.sin(a01);
    const x10 = r0 * Math.cos(a10);
    const y10 = r0 * Math.sin(a10);
    if (rc > EPS) {
      const x11 = r1 * Math.cos(a11);
      const y11 = r1 * Math.sin(a11);
      const x00 = r0 * Math.cos(a00);
      const y00 = r0 * Math.sin(a00);
      if (da < Math.PI) {
        const oc = intersect(x01, y01, x00, y00, x11, y11, x10, y10);
        if (oc) {
          const ax = x01 - oc[0];
          const ay = y01 - oc[1];
          const bx = x11 - oc[0];
          const by = y11 - oc[1];
          const kc =
            1 /
            Math.sin(
              acos(
                (ax * bx + ay * by) /
                  (Math.sqrt(ax * ax + ay * ay) * Math.sqrt(bx * bx + by * by)),
              ) / 2,
            );
          const lc = Math.sqrt(oc[0] * oc[0] + oc[1] * oc[1]);
          rc0 = Math.min(rc, (r0 - lc) / (kc - 1));
          rc1 = Math.min(rc, (r1 - lc) / (kc + 1));
        } else {
          rc0 = rc1 = 0;
        }
      }
      if (!(da1 > EPS)) out.moveTo(x01, y01);
      else if (rc1 > EPS) {
        const t0 = cornerTangents(x00, y00, x01, y01, r1, rc1, cw);
        const t1 = cornerTangents(x11, y11, x10, y10, r1, rc1, cw);
        out.moveTo(t0.cx + t0.x01, t0.cy + t0.y01);
        if (rc1 < rc)
          out.arc(
            t0.cx,
            t0.cy,
            rc1,
            Math.atan2(t0.y01, t0.x01),
            Math.atan2(t1.y01, t1.x01),
            !cw,
          );
        else {
          out.arc(
            t0.cx,
            t0.cy,
            rc1,
            Math.atan2(t0.y01, t0.x01),
            Math.atan2(t0.y11, t0.x11),
            !cw,
          );
          out.arc(
            0,
            0,
            r1,
            Math.atan2(t0.cy + t0.y11, t0.cx + t0.x11),
            Math.atan2(t1.cy + t1.y11, t1.cx + t1.x11),
            !cw,
          );
          out.arc(
            t1.cx,
            t1.cy,
            rc1,
            Math.atan2(t1.y11, t1.x11),
            Math.atan2(t1.y01, t1.x01),
            !cw,
          );
        }
      } else {
        out.moveTo(x01, y01);
        out.arc(0, 0, r1, a01, a11, !cw);
      }
      if (!(r0 > EPS) || !(da0 > EPS)) out.lineTo(x10, y10);
      else if (rc0 > EPS) {
        const t0 = cornerTangents(x10, y10, x11, y11, r0, -rc0, cw);
        const t1 = cornerTangents(x01, y01, x00, y00, r0, -rc0, cw);
        out.lineTo(t0.cx + t0.x01, t0.cy + t0.y01);
        if (rc0 < rc)
          out.arc(
            t0.cx,
            t0.cy,
            rc0,
            Math.atan2(t0.y01, t0.x01),
            Math.atan2(t1.y01, t1.x01),
            !cw,
          );
        else {
          out.arc(
            t0.cx,
            t0.cy,
            rc0,
            Math.atan2(t0.y01, t0.x01),
            Math.atan2(t0.y11, t0.x11),
            !cw,
          );
          out.arc(
            0,
            0,
            r0,
            Math.atan2(t0.cy + t0.y11, t0.cx + t0.x11),
            Math.atan2(t1.cy + t1.y11, t1.cx + t1.x11),
            cw,
          );
          out.arc(
            t1.cx,
            t1.cy,
            rc0,
            Math.atan2(t1.y11, t1.x11),
            Math.atan2(t1.y01, t1.x01),
            !cw,
          );
        }
      } else out.arc(0, 0, r0, a10, a00, cw);
    } else {
      if (!(da1 > EPS)) out.moveTo(x01, y01);
      else {
        out.moveTo(x01, y01);
        out.arc(0, 0, r1, a01, a11, !cw);
      }
      if (!(r0 > EPS) || !(da0 > EPS)) out.lineTo(x10, y10);
      else out.arc(0, 0, r0, a10, a00, cw);
    }
  }
  out.closePath();
  return out.toString();
}

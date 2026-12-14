export const GRID_PRESETS = {
  hero: {
    radius: 260,
    attraction: 0.38,
    sigma: 120,
    maxDisplacement: 28,
    waveStrength: 1,
    fullBleed: true,
    glowStrength: 1,
    recoveryMs: 650,
  },
  dashboard: {
    radius: 200,
    attraction: 0.24,
    sigma: 95,
    maxDisplacement: 14,
    waveStrength: 0.3,
    fullBleed: false,
    glowStrength: 0.6,
    recoveryMs: 450,
  },
  builder: {
    radius: 120,
    attraction: 0.07,
    sigma: 60,
    maxDisplacement: 3,
    waveStrength: 0,
    fullBleed: false,
    glowStrength: 0.25,
    recoveryMs: 250,
  },
} as const;

export type GridVariant = keyof typeof GRID_PRESETS;

// 벡터 양 축에 같은 배율을 곱한다. 반경 바깥쪽에서 값과 기울기가 함께 0이 된다.
export function attractionScale(
  {
    radius,
    sigma,
    attraction,
    maxDisplacement,
  }: {
    radius: number;
    sigma: number;
    attraction: number;
    maxDisplacement: number;
  },
  distanceSquared: number,
) {
  if (distanceSquared >= radius * radius) return 0;
  const edge = Math.min(1, 2 * (1 - distanceSquared / (radius * radius)));
  const scale =
    attraction *
    Math.exp(-distanceSquared / (2 * sigma * sigma)) *
    edge *
    edge *
    (3 - 2 * edge);
  return scale * scale * distanceSquared > maxDisplacement * maxDisplacement
    ? maxDisplacement / Math.sqrt(distanceSquared)
    : scale;
}

// 지정 시간에 잔차가 0.1% 미만이 되는 지수 감쇠. 장시간 중단 후 첫 프레임은 제한한다.
export function approach(
  value: number,
  target: number,
  dt: number,
  duration: number,
) {
  const rest = (value - target) * Math.exp((-7 * Math.min(dt, 50)) / duration);
  return Math.abs(rest) < 0.001 ? target : target + rest;
}

export const GRID_MODES = ["dots", "lines", "mesh"] as const;
export type GridMode = (typeof GRID_MODES)[number];

export interface GridMetrics {
  gap: number;
  dotSize: number;
  left: number;
  top: number;
}

export interface GridSettings {
  mode?: GridMode;
  strength?: number;
}

export interface GridPoint {
  x: number;
  y: number;
  intensity: number;
}

// Strength는 화면별 상한에 대한 백분율(0..100)이다. 유한하지 않은 값은 100으로 본다.
export function clampGridStrength(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 100;
}

export function gridStrength(value: number) {
  return clampGridStrength(value) / 100;
}

// 물결 위상의 행 상수 부분. 한 행의 모든 꼭짓점이 공유하므로 행마다 한 번만 계산한다.
export function ripplePhase(oy: number, phase: number) {
  return oy * 0.007 + phase + Math.sin(oy * 0.018 - phase);
}

// 모든 모드가 같은 원점과 변위를 사용한다. out은 한 프레임의 모든 꼭짓점에서 재사용한다.
export function projectPoint(
  out: GridPoint,
  preset: (typeof GRID_PRESETS)[GridVariant],
  ox: number,
  oy: number,
  x: number,
  y: number,
  amount: number,
  wave: number,
  rowPhase: number,
) {
  const dx = x - ox,
    dy = y - oy;
  const k = amount ? amount * attractionScale(preset, dx * dx + dy * dy) : 0;
  out.intensity = k / preset.attraction;
  const ripple =
    wave &&
    wave *
      (preset.fullBleed ? 1 : out.intensity) *
      Math.sin(ox * 0.012 + rowPhase);
  const offsetX = dx * k + ripple;
  const offsetY = dy * k + ripple * 0.8;
  const lengthSquared = offsetX * offsetX + offsetY * offsetY;
  const limit = preset.maxDisplacement;
  const scale =
    ripple && lengthSquared > limit * limit
      ? limit / Math.sqrt(lengthSquared)
      : 1;
  out.x = ox + offsetX * scale;
  out.y = oy + offsetY * scale;
}

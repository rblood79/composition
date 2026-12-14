import { describe, expect, it } from "vitest";
import {
  GRID_PRESETS,
  attractionScale,
  approach,
  projectPoint,
  ripplePhase,
  gridStrength,
} from "./gridMotion";

const { hero, dashboard, builder } = GRID_PRESETS;

describe("dot grid motion in CSS pixels", () => {
  it("keeps origins immutable and attracts deterministically toward the cursor", () => {
    const origin = Object.freeze({ x: 20, y: 60 });
    const calculate = () => {
      const dx = 80 - origin.x,
        dy = 20 - origin.y;
      const k = attractionScale(hero, dx * dx + dy * dy);
      return [origin.x + dx * k, origin.y + dy * k];
    };
    const [x, y] = calculate();
    expect(calculate()).toEqual([x, y]);
    expect(x).toBeGreaterThan(20);
    expect(y).toBeLessThan(60);
    expect(origin).toEqual({ x: 20, y: 60 });
  });
  it.each(Object.values(GRID_PRESETS))(
    "decreases smoothly to zero at $radius and caps the vector",
    (p) => {
      let previous: number = p.attraction;
      for (let i = 0; i < p.radius; i++) {
        const k = attractionScale(p, i * i);
        expect(k).toBeLessThanOrEqual(previous);
        expect(Math.hypot(i * 0.6 * k, i * 0.8 * k)).toBeLessThanOrEqual(
          p.maxDisplacement + 1e-8,
        );
        previous = k;
      }
      expect(attractionScale(p, (p.radius - 0.001) ** 2)).toBeLessThan(1e-8);
      expect(attractionScale(p, p.radius ** 2)).toBe(0);
      expect(attractionScale(p, Infinity)).toBe(0);
    },
  );
  it("caps an otherwise excessive diagonal displacement", () => {
    expect(
      attractionScale({ ...hero, maxDisplacement: 1 }, 100) * 10,
    ).toBeCloseTo(1);
  });
  it("preserves intensity order and never waves in the editor", () => {
    const strength = Object.values(GRID_PRESETS).map((p) =>
      attractionScale(p, 3600),
    );
    expect(strength[0]).toBeGreaterThan(strength[1]);
    expect(strength[1]).toBeGreaterThan(strength[2]);
    expect(dashboard.glowStrength).toBeLessThan(hero.glowStrength);
    expect(builder.waveStrength).toBe(0);
    expect(builder.waveStrength).toBe(0);
  });
  it.each([hero, dashboard, builder])(
    "settles without overshoot at 60 and 120 Hz ($recoveryMs ms)",
    (p) => {
      const recover = (hz: number, seconds: number) => {
        let value = 1;
        for (let i = 0; i < seconds * hz; i++) {
          const next = approach(value, 0, 1000 / hz, p.recoveryMs);
          expect(next).toBeGreaterThanOrEqual(0);
          expect(next).toBeLessThanOrEqual(value);
          value = next;
        }
        return value;
      };
      expect(recover(60, 0.1)).toBeCloseTo(recover(120, 0.1), 6);
      expect(recover(60, 1)).toBe(0);
      expect(approach(1, 0, 5000, p.recoveryMs)).toBe(
        approach(1, 0, 50, p.recoveryMs),
      );
    },
  );
});

it("normalizes runtime strength and preserves preset limits", () => {
  expect([-1, 0, 50, 100, 150, NaN].map(gridStrength)).toEqual([
    0, 0, 0.5, 1, 1, 1,
  ]);
  const point = { x: 0, y: 0, intensity: 0 };
  for (const preset of Object.values(GRID_PRESETS)) {
    projectPoint(point, preset, 0, 0, 60, 0, 1, 0, 0);
    const full = point.x;
    expect(full).toBeGreaterThan(0);
    expect(full).toBeLessThanOrEqual(preset.maxDisplacement);
    projectPoint(point, preset, 0, 0, 60, 0, 0.5, 0, 0);
    expect(point.x).toBeCloseTo(full / 2);
    projectPoint(point, preset, 0, 0, 60, 0, 0, 0, 0);
    expect(point).toEqual({ x: 0, y: 0, intensity: 0 });
  }
});

it("limits the combined ripple and attraction even when both align", () => {
  const point = { x: 0, y: 0, intensity: 0 };
  projectPoint(point, hero, 0, 0, 90, 72, 1, 1, ripplePhase(0, Math.PI / 2));
  expect(Math.hypot(point.x, point.y)).toBeLessThanOrEqual(
    hero.maxDisplacement + 1e-8,
  );
});

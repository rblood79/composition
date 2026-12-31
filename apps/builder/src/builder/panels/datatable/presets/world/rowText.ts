/** ADR-355 — how the models' rows write a day, a time and a row's own number, and are made once. */
import type { SampleWorld } from "./world";

/** Made once for a world: a model reads what another one's rows say happened. */
export const oncePerWorld = <T>(make: (world: SampleWorld) => T) => {
  const made = new WeakMap<SampleWorld, { readonly value: T }>();
  return (world: SampleWorld): T => {
    let held = made.get(world);
    if (!held) made.set(world, (held = { value: make(world) }));
    return held.value;
  };
};

export const HOUR = 3_600_000;
export const isoDay = (time: number) =>
  new Date(time).toISOString().slice(0, 10);
/** A wall time with no zone, as the date fields read it. */
export const isoTime = (time: number) =>
  new Date(time).toISOString().slice(0, 16);
export const dayAt = (value: unknown) =>
  Date.parse(`${String(value)}T00:00:00Z`);
export const numberer = (prefix: string) => {
  let number = 0;
  return () => `${prefix}-${String((number += 1)).padStart(4, "0")}`;
};

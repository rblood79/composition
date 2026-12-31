/**
 * ADR-311 G0 — moves the page clock (`VITE_ADR311_NOW`, an ISO instant) before anything reads it, so
 * a run on another month shows which palette items draw the current day.
 */
const now = import.meta.env.VITE_ADR311_NOW as string | undefined;
if (now) {
  const RealDate = Date;
  const shift = RealDate.parse(now) - RealDate.now();
  globalThis.Date = class extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(RealDate.now() + shift);
      else super(...(args as [number]));
    }
    static now() {
      return RealDate.now() + shift;
    }
  } as DateConstructor;
}

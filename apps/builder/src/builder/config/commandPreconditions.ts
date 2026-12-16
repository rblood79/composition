import type { PreconditionResult } from "./commandMeta";

export const OK: PreconditionResult = { ok: true };
export const fail = (reason: string): PreconditionResult => ({
  ok: false,
  reason,
});

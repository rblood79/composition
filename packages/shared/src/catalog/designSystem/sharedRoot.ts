/**
 * ADR-345 (round 2 h11) — a rule whose DOM root class belongs to another type. RAC puts its own
 * name on the root (`.react-aria-{source.component}`): when a binding's RAC component differs from
 * the rule key (case aside), the generated sheet of the key could never match — the owner's sheet
 * draws the root and the rule's values are the Canvas's. Today: TextArea → TextField (RAC has no
 * TextArea container; `.react-aria-TextArea` is the inner `<textarea>`).
 *
 * One judgement for the generator (`cssInputs.ts` skips the key's sheet) and the static gate
 * (`adr345SharedRoot.static.test.ts`) — a set that replaces one of a pair must replace both (V9).
 */
import { getPrimitiveBinding } from "../bindings";

export function catalogSharedRootOwner(type: string): string | undefined {
  const source = getPrimitiveBinding(type)?.source;
  if (source?.kind !== "rac") return undefined;
  if (source.component === type) return undefined;
  if (source.component.toLowerCase() === type.toLowerCase()) return undefined;
  return source.component;
}

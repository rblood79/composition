/**
 * ADR-248 Phase 4e-5: the document host of agent commands. The open Builder installs one
 * (`setAgentCommandHost`); the agent executor (ADR-196) and the header menu (ADR-249) ask it first
 * — a plan runs, a reason refuses (the precondition), `undefined` leaves the command to its
 * default adapter and `COMMAND_META` precondition (view commands: zoom, panels). Without a host
 * the old store adapters apply.
 */
import { createHostSlot } from "../hostSlot";
import type { PreconditionResult } from "../../builder/config/commandMeta";
import type { ShortcutId } from "../../builder/config/keyboardShortcuts";

export interface AgentCommandPlan {
  run(): void | Promise<void>;
}

export interface AgentCommandHost {
  /** What the command does now: a plan, a refusal reason, or `undefined` (not this host's). */
  plan(id: ShortcutId): AgentCommandPlan | { reason: string } | undefined;
  /** The history position after a document command (the log's `historyIndex`). */
  historyIndex(): number;
  /**
   * The i18n key of a command whose label follows the selection (create / detach component);
   * `undefined` = the definition's label or the old semantic action table.
   */
  labelKey?(id: ShortcutId): string | undefined;
  /**
   * ADR-345 Phase 4 — `designSystem.import`: the set's JSON text, checked and stored as one history
   * step (the Themes panel's import). Absent = this host has no project to import into.
   */
  importDesignSystem?(
    text: string,
  ): Promise<
    | { ok: true; historyIndex?: number }
    | { ok: false; status: "declined" | "error"; reason: string }
  >;
  /**
   * ADR-356 — `delivery.export`: the project checked and downloaded as a delivery zip, as the File
   * menu's dialog does. Absent = no project is open.
   */
  exportDelivery?(): Promise<
    { ok: true } | { ok: false; status: "error"; reason: string }
  >;
}

export const { get: getAgentCommandHost, set: setAgentCommandHost } =
  createHostSlot<AgentCommandHost>();

/** The host's selection-dependent label key of a command (`undefined` = not the host's). */
export function hostCommandLabelKey(id: ShortcutId): string | undefined {
  return getAgentCommandHost()?.labelKey?.(id);
}

/** The host's precondition of a command (`undefined` = the host leaves it to `COMMAND_META`). */
export function hostPrecondition(
  id: ShortcutId,
): PreconditionResult | undefined {
  const plan = getAgentCommandHost()?.plan(id);
  if (!plan) return undefined;
  return "run" in plan ? { ok: true } : { ok: false, reason: plan.reason };
}

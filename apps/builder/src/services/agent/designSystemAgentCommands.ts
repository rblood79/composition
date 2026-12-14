/**
 * DESIGN_SYSTEM_AGENT_COMMANDS — the `designSystem.*` agent command's adapter (ADR-345 Phase 4).
 *
 * `designSystem.import` runs what the Themes panel's 「Import JSON…」 runs — the open Builder's
 * design system host (`AgentCommandHost.importDesignSystem` → `importStoredDesignSystem`): the set is
 * checked (validator · the Builder's checks), then stored with one `createDesignSystem` step. This
 * file does not touch the document itself.
 *
 * The one value export is the adapter table — the executor's allowlist → precondition → confirm gate
 * is the only way in (ADR-196 rule 5, `designSystemCommandMeta.static.test.ts`).
 */
import type {
  DesignSystemAgentCommandId,
  DesignSystemCommandArgs,
} from "../../builder/config/designSystemCommandMeta";
import { getAgentCommandHost } from "./agentCommandHost";

export type DesignSystemAgentOutcome =
  | { ok: true; historyIndex?: number }
  | { ok: false; status: "declined" | "error"; reason: string };

export type DesignSystemAgentAdapter = (
  args: DesignSystemCommandArgs,
) => Promise<DesignSystemAgentOutcome>;

export const DESIGN_SYSTEM_AGENT_COMMANDS: Readonly<
  Record<DesignSystemAgentCommandId, DesignSystemAgentAdapter>
> = {
  "designSystem.import": async (args) => {
    const host = getAgentCommandHost();
    if (!host?.importDesignSystem)
      return { ok: false, status: "error", reason: "no-project" };
    const text = typeof args.text === "string" ? args.text : "";
    return host.importDesignSystem(text);
  },
};

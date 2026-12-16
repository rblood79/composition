import {
  useAgentCommandLogStore,
  type AgentCommandLogEntry,
} from "../../builder/stores/agentCommandLog";

export function recordAgentCommand(
  entry: Omit<AgentCommandLogEntry, "seq" | "ts">,
): void {
  useAgentCommandLogStore.getState().append({ ...entry, ts: Date.now() });
}

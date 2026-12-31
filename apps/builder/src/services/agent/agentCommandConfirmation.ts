/**
 * agent 명령 승인 채널 (ADR-196 Phase 3).
 *
 * `confirm: true` 명령 (`delete` · `cut` · `detachInstance`) 은 이 채널로 사용자에게 묻고,
 * 승인 없이는 실행 0 (HC3). 구조는 `utils/editingSemanticsImpactConfirmation.ts` 와 같은
 * 어법 — 요청을 구독 중인 host 다이얼로그가 열고, `resolve...` 로 Promise 를 닫는다.
 *
 * **host 가 없으면 승인이 아니라 거부** (`false`). 기존 편집 다이얼로그는 `window.confirm`
 * 으로 물러서지만 agent 경로는 그럴 수 없다 — 호출자가 사람이 아니라서 native 모달을
 * 띄우면 자동화(Chrome MCP/헤드리스)가 그 자리에서 멈추고, "물어볼 수 없는 상태" 를
 * 통과로 해석하면 승인 없는 파괴가 생긴다 (HC3). 승인 UI 가 살아 있을 때만 파괴적
 * 명령이 실행된다.
 */
import { createPromptChannel } from "../promptChannel";
import type { ShortcutId } from "../../builder/config/keyboardShortcuts";
import type { CommandMeta } from "../../builder/config/commandMeta";
import type { DataAgentCommandId } from "../../builder/config/dataCommandMeta";
import type { DeliveryAgentCommandId } from "../../builder/config/deliveryCommandMeta";
import type { DesignSystemAgentCommandId } from "../../builder/config/designSystemCommandMeta";
import type { AgentHost } from "../../builder/stores/agentCommandLog";

/** ADR-213 — 데이터 proposal (`"data.propose"`) 과 `data.*` 명령은 단축키 id 축 밖. */
export type AgentConfirmationId =
  | ShortcutId
  | DataAgentCommandId
  | DesignSystemAgentCommandId
  | DeliveryAgentCommandId
  | "data.propose";

export interface AgentCommandConfirmationRequest {
  id: AgentConfirmationId;
  summary: string;
  mutation: CommandMeta["mutation"];
  undo: CommandMeta["undo"];
  host: AgentHost;
  args?: unknown;
}

const channel = createPromptChannel<AgentCommandConfirmationRequest, boolean>(
  false,
);
export const hasAgentCommandConfirmationHost = channel.hasHost;
export const subscribeAgentCommandConfirmation = channel.subscribe;
export const resolveAgentCommandConfirmation = channel.resolve;

export function requestAgentCommandConfirmation(
  request: AgentCommandConfirmationRequest,
): Promise<boolean> {
  if (!channel.hasHost()) return Promise.resolve(false);
  return channel.request(request);
}

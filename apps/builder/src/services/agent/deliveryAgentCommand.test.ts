/** ADR-356 §8 — `delivery.export`: nothing leaves before the author's yes, and each call is one record. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAgentCommandLogStore } from "../../builder/stores/agentCommandLog";
import { setAgentCommandHost, type AgentCommandHost } from "./agentCommandHost";
import { executeAgentCommand } from "./executeAgentCommand";

let uninstall = () => {};
const install = (exportDelivery?: AgentCommandHost["exportDelivery"]) => {
  uninstall = setAgentCommandHost({
    plan: () => undefined,
    historyIndex: () => 0,
    ...(exportDelivery ? { exportDelivery } : {}),
  });
};
const run = (answer: boolean) =>
  executeAgentCommand("delivery.export", undefined, {
    host: "ai-panel",
    requestConfirm: async () => answer,
  });

beforeEach(() => useAgentCommandLogStore.setState({ entries: [] }));
afterEach(() => uninstall());

describe("delivery.export", () => {
  it("승인하지 않으면 내보내지 않는다", async () => {
    const exportDelivery = vi.fn(async () => ({ ok: true }) as const);
    install(exportDelivery);
    expect(await run(false)).toMatchObject({ status: "declined" });
    expect(exportDelivery).not.toHaveBeenCalled();
    expect(await run(true)).toMatchObject({ status: "ok", undoable: false });
    expect(exportDelivery).toHaveBeenCalledTimes(1);
    expect(useAgentCommandLogStore.getState().entries).toHaveLength(2);
  });

  it("막힌 점검의 이유를 돌려준다 · 열린 프로젝트가 없으면 묻지 않는다", async () => {
    install(async () => ({
      ok: false,
      status: "error",
      reason: "blocked: credential",
    }));
    expect(await run(true)).toMatchObject({
      status: "error",
      reason: "blocked: credential",
    });
    uninstall();
    install();
    expect(await run(true)).toMatchObject({
      status: "precondition-failed",
      reason: "no-project",
    });
  });
});

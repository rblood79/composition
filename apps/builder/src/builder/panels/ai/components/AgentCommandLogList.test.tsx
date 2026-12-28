import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { I18nProvider } from "@/i18n";
import enUS from "@/i18n/messages/en-US";
import koKR from "@/i18n/messages/ko-KR";
import { DATA_COMMAND_META } from "../../../config/dataCommandMeta";
import { DESIGN_SYSTEM_COMMAND_META } from "../../../config/designSystemCommandMeta";
import {
  useAgentCommandLogStore,
  type AgentCommandLogEntry,
} from "../../../stores/agentCommandLog";
import { DATA_PROPOSAL_COMMAND_ID } from "../../../../services/ai/data/dataProposalDispatcher";
import { AgentCommandLogList } from "./AgentCommandLogList";

const SRC = resolve(__dirname, "../../../..");
const strings = (messages: unknown) =>
  (messages as { strings: Record<string, unknown> }).strings;

function shown(entry: Partial<AgentCommandLogEntry>): string {
  cleanup();
  useAgentCommandLogStore.getState().clear();
  useAgentCommandLogStore.getState().append({
    ts: 0,
    host: "ai-panel",
    id: "zoomToFit",
    status: "ok",
    mutation: "view",
    undoable: false,
    durationMs: 1,
    ...entry,
  });
  const { container } = render(
    <I18nProvider initialLocale="ko-KR">
      <AgentCommandLogList />
    </I18nProvider>,
  );
  return container.querySelector("li")!.textContent!.replace(/\s+/g, " ");
}

afterEach(() => {
  cleanup();
  useAgentCommandLogStore.getState().clear();
});

/** 기록은 agent 가 읽는 코드이고 화면은 사용자 말이다. */
describe("AgentCommandLogList", () => {
  it("명령 이름과 까닭을 사용자 말로 보인다", () => {
    expect(shown({})).toBe("화면에 맞추기실행");
    expect(
      shown({
        id: "data.openTable",
        status: "precondition-failed",
        reason: "collection-not-found",
      }),
    ).toBe("테이블 열기조건 미충족 · 테이블을 찾지 못함");
    // (저장된 기록은 코드 그대로다.)
    expect(useAgentCommandLogStore.getState().entries[0]!.reason).toBe(
      "collection-not-found",
    );
  });

  it("승인 거부는 같은 말을 두 번 하지 않는다", () => {
    expect(shown({ status: "declined", reason: "user-declined" })).toBe(
      "화면에 맞추기승인 거부",
    );
  });

  it("실행 중 오류의 문장은 그대로, 내부 코드는 상태만", () => {
    expect(shown({ status: "error", reason: "HTTP 401" })).toContain(
      "오류 · HTTP 401",
    );
    for (const reason of [
      "NODE_REQUIRED: project:node:x",
      "CATALOG_STEP_ABORTED:boom",
      "some-new-code",
    ])
      expect(shown({ status: "error", reason })).toBe("화면에 맞추기오류");
  });

  it("코드가 내는 까닭 · data 명령에는 두 언어의 문구가 있다", () => {
    const codes = new Set<string>();
    for (const file of [
      "services/agent/executeAgentCommand.ts",
      "services/agent/dataAgentCommands.ts",
      "services/agent/designSystemAgentCommands.ts",
      "services/ai/data/pasteProposal.ts",
      "builder/catalogRuntime/agentHost.ts",
      "builder/config/commandMeta.ts",
      "builder/config/dataCommandMeta.ts",
      "builder/config/designSystemCommandMeta.ts",
    ]) {
      const source = readFileSync(resolve(SRC, file), "utf8");
      for (const [, code] of source.matchAll(
        /(?:\bfail\(|\berror\(|reason: |\?\? |: |\? )"([a-z]+(?:-[a-z]+)+)"/g,
      ))
        codes.add(code!);
      for (const [, code] of source.matchAll(
        /finishDenied\([^)]*?"[a-z-]+",\s*"([a-z-]+)"/g,
      ))
        codes.add(code!);
    }
    for (const reason of [
      "empty",
      "not-tabular",
      "no-rows",
      "rows-not-objects",
    ])
      codes.add(`paste-${reason}`);
    codes.add("external");
    codes.delete("user-declined");
    // (상태 이름 — 까닭이 아니다.)
    codes.delete("precondition-failed");
    expect(codes.size).toBeGreaterThan(15);
    const keys = [
      ...[...codes].map((code) => `ai.logReason.${code}`),
      ...[
        ...Object.keys(DATA_COMMAND_META),
        ...Object.keys(DESIGN_SYSTEM_COMMAND_META),
        DATA_PROPOSAL_COMMAND_ID,
      ].map((id) => `agentConfirm.commandText.${id}`),
    ];
    for (const messages of [koKR, enUS])
      expect(keys.filter((key) => !strings(messages)[key])).toEqual([]);
  });
});

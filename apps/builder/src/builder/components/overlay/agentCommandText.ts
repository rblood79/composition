import { translateKey } from "@/i18n";

/** 명령 이름 — 단축키 명령은 명령 목록과 같은 문구, 그 밖은 `agentConfirm.commandText`. 제안 요약은 이미 번역돼 온다. */
export function commandText(
  { id, summary }: { id: string; summary: string },
  t: Parameters<typeof translateKey>[0],
): string {
  return translateKey(
    t,
    `command.${id}`,
    translateKey(t, `agentConfirm.commandText.${id}`, summary),
  );
}

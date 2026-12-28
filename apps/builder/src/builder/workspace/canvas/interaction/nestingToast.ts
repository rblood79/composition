/**
 * 중첩 preflight 결과 토스트 — 옮겼으면 warning (+ 되돌리기), 못 옮겼으면 error. 문구는 toast
 * store 의 `messageKey` 채널로 넘겨 렌더 시점에 언어를 해소한다 (하드코딩하면 토스트가 떠 있는
 * 동안 언어를 바꿔도 직전 언어가 남는다 — `stores/toast.ts`). 되돌리기는 호출자가 준다
 * (구 앱 = store undo · catalog 앱 = workspace undo).
 */
import type { NestingViolation } from "@composition/shared";

import { useToastStore } from "../../../stores/toast";
import {
  TOAST_ACTION_MS,
  TOAST_REASON_MS,
} from "../../../components/feedback/toastDurations";

type NoticeKind = "leaf" | "owner" | "notAllowed";

function classify(v: NestingViolation): NoticeKind {
  if (v.leafParent || v.layer === "pen-structure") return "leaf";
  if (v.owners && v.owners.length > 0) return "owner";
  return "notAllowed";
}

function paramsOf(
  v: NestingViolation,
  target?: string,
): Record<string, string> {
  return {
    parent: v.parentType,
    child: v.childType,
    owners: (v.owners ?? []).join(" · "),
    target: target ?? "",
  };
}

const RELOCATED_KEY: Record<NoticeKind, string> = {
  leaf: "errors.nestingLeafRelocated",
  owner: "errors.nestingOwnerRelocated",
  notAllowed: "errors.nestingNotAllowedRelocated",
};

const REJECTED_KEY: Record<NoticeKind, string> = {
  leaf: "errors.nestingLeafRejected",
  owner: "errors.nestingOwnerRejected",
  notAllowed: "errors.nestingNotAllowedRejected",
};

/**
 * 옮긴 뒤 부른다 — 이동이 실제로 일어난 다음이어야 되돌리기가 그 이동을 되돌린다. `onUndo` 는 이
 * relocation 이 history entry **하나**에 대응할 때만 넘긴다 (여러 entry 를 남기는 경로에서 undo
 * 1회는 마지막 하나만 되돌린다).
 */
export function showNestingRelocatedToast(
  violation: NestingViolation,
  relocatedToLabel: string,
  onUndo?: () => void,
): void {
  const kind = classify(violation);
  useToastStore.getState().showToast("warning", RELOCATED_KEY[kind], {
    // 두 줄 문구를 읽고 되돌리기까지 가야 한다 — 기본 5초는 짧다. hover·focus 중에는
    // 타이머가 멈추므로 (`pauseToast`) 실제 상한은 사용자가 정한다.
    duration: TOAST_ACTION_MS,
    bypassCooldown: true,
    messageKey: RELOCATED_KEY[kind],
    messageParams: paramsOf(violation, relocatedToLabel),
    ...(onUndo
      ? { action: { label: "Undo", labelKey: "errors.undo", onClick: onUndo } }
      : {}),
  });
}

export function notifyNestingRejected(violation: NestingViolation): void {
  const kind = classify(violation);
  useToastStore.getState().showToast("error", REJECTED_KEY[kind], {
    duration: TOAST_REASON_MS,
    bypassCooldown: true,
    messageKey: REJECTED_KEY[kind],
    messageParams: paramsOf(violation),
  });
}

/**
 * IME 조합 중 Enter 판정 — 한글 · 일본어 · 중국어 입력기는 Enter 로 후보 글자를 확정한다.
 * 이 keydown 을 커밋 · 전송으로 처리하면 마지막 글자가 잘리거나 중복된다.
 * Safari 는 `compositionend` 가 먼저 와서 `isComposing` 이 이미 false 이므로 `keyCode === 229` 도 본다.
 * 사용: `if (e.key === "Enter" && !isImeComposing(e)) …` — 조합 중 Enter 는 입력기에 맡긴다.
 */
export interface ImeKeyEventLike {
  keyCode?: number;
  isComposing?: boolean;
  nativeEvent?: { isComposing?: boolean };
}

export function isImeComposing(event: ImeKeyEventLike): boolean {
  return (
    event.isComposing === true ||
    event.nativeEvent?.isComposing === true ||
    event.keyCode === 229
  );
}

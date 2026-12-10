import type { ReactNode } from "react";

import "./FieldChip.css";

/**
 * 입력 상자 안의 칩 — 값이 어디서 왔는지 (테마 · 토큰 이름) 를 값 글자 앞에 붙인다. 높이는 상자 안의
 * 다른 요소 (견본 · ▾) 와 같은 20.
 */
export function FieldChip({
  children,
  tone = "neutral",
  token,
}: {
  children: ReactNode;
  /** `accent` = 「테마」 (글꼴), `neutral` = 토큰 이름 (그림자) */
  tone?: "neutral" | "accent";
  token?: string;
}) {
  return (
    <span className="field-chip" data-tone={tone} data-token={token}>
      {children}
    </span>
  );
}

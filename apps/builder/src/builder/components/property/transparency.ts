import type { CSSProperties } from "react";

import "./transparency.css";

/**
 * 투명한 색을 체크무늬 위에 보인다 — 무늬 (`--transparency-checker`) 는 transparency.css 하나. 색 · 이미지를
 * 인라인으로 그리는 자리가 쓴다. (사용자 컴포넌트의 무늬는 catalog 가 그린다 — `colorHandle.ts`.)
 */
export function imageOverChecker(
  image: string,
  size: CSSProperties["backgroundSize"] = "auto",
): CSSProperties {
  return {
    backgroundImage: `${image}, var(--transparency-checker)`,
    backgroundSize: `${size}, var(--transparency-checker-size)`,
    backgroundPosition: "center, 0 0",
    backgroundRepeat: "no-repeat, repeat",
  };
}

/** CSS 색 하나 — 불투명하면 무늬 없이 그대로 (가장자리에 무늬가 비치지 않게). */
export function colorOverChecker(css: string, alpha: number): CSSProperties {
  return alpha < 1
    ? imageOverChecker(`linear-gradient(${css}, ${css})`)
    : { backgroundColor: css };
}

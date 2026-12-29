/** 차트의 조작 부품 (도구 줄 · 고정 버튼) 을 받지 못했다 — 그림은 그대로 두고 그 부품의 모서리에 알린다. */
import type { ReactElement } from "react";
import { ChunkFailure } from "../../chunk/ChunkFailure";

export const chartPartFailure =
  (corner: "left" | "right") =>
  (retry: () => Promise<void>): ReactElement => (
    <div
      style={{
        position: "absolute",
        top: 0,
        [corner]: 0,
        padding: "4px 8px",
        color: "var(--chart-text, currentColor)",
        background: "var(--chart-tooltip-bg, Canvas)",
        border: "1px solid var(--chart-grid, currentColor)",
        borderRadius: "var(--chart-tooltip-radius)",
        zIndex: 5,
      }}
    >
      <ChunkFailure retry={retry} />
    </div>
  );

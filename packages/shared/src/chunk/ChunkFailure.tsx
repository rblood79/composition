/** Preview · Publish 에서 받지 못한 부품의 자리 — 한 줄 알림과 「다시 시도」. 색 · 글꼴은 그 자리의 것을 물려받는다. */
import type { ReactElement } from "react";
import { useComponentStrings } from "../i18n";

export function ChunkFailure({
  retry,
  autoFocus,
}: {
  retry: () => Promise<void>;
  /** 열린 오버레이의 내용 자리 — 초점이 안에 있어야 Escape 로 닫힌다. */
  autoFocus?: boolean;
}): ReactElement {
  const strings = useComponentStrings();
  return (
    <div role="alert" data-chunk-failure="">
      {strings("partLoadFailed")}{" "}
      <button
        type="button"
        autoFocus={autoFocus}
        // (또 받지 못하면 알림이 그대로 남는다.)
        onClick={() => void retry().catch(() => {})}
      >
        {strings("retry")}
      </button>
    </div>
  );
}

/** `ChunkBoundary` `failed` — 내용이 통째로 빠지는 자리. */
export const chunkFailure = (retry: () => Promise<void>): ReactElement => (
  <ChunkFailure retry={retry} />
);

/** 열린 오버레이 안의 `chunkFailure`. */
export const chunkFailureInOverlay = (
  retry: () => Promise<void>,
): ReactElement => <ChunkFailure retry={retry} autoFocus />;

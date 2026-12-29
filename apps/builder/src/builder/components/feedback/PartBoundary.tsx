/**
 * Builder 패널 안에서 나눠 받는 조각 (`chunkLazy`) 의 자리. 받는 동안은 비워 두고, 받지 못하면 그 자리에 알림과
 * 「다시 시도」 를 그린다 — 패널의 다른 칸 · Canvas 는 그대로다. (패널 전체는 `lazyPanel`.)
 */
import type { ReactNode } from "react";
import { Button } from "react-aria-components/Button";
import { ChunkBoundary } from "../../../../../../packages/shared/src/chunk/ChunkBoundary";
import { useI18n } from "../../../i18n";

export function PartBoundary({ children }: { children: ReactNode }) {
  return (
    <ChunkBoundary
      fallback={null}
      failed={(retry) => <PartLoadError retry={retry} />}
    >
      {children}
    </ChunkBoundary>
  );
}

function PartLoadError({ retry }: { retry: () => Promise<void> }) {
  const { t } = useI18n();
  return (
    <div className="part-load-error" role="alert">
      <span>{t("panel.partLoadFailed")}</span>
      <Button
        className="control-button"
        onPress={() =>
          void retry().catch(() => {
            // 재배포로 파일이 사라졌으면 새로고침만 낫는다 (문서는 이미 저장돼 있다). 연결이 끊긴 동안의
            // 새로고침은 Builder 까지 잃으므로 알림을 그대로 둔다.
            if (navigator.onLine) window.location.reload();
          })
        }
      >
        {t("panel.retry")}
      </Button>
    </div>
  );
}

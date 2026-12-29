/**
 * 나눠 받는 부품 (chunk) — `React.lazy` 대신 쓴다. 받지 못하면 (재배포로 옛 파일이 사라짐 · 네트워크 끊김) 렌더 오류가
 * 아니라 `ChunkLoadError` 를 내고, 가장 가까운 `ChunkBoundary` 가 그 자리만 바꿔 그린다. `React.lazy` 를 그대로 쓰면
 * 실패가 뿌리까지 올라가 화면 전체가 사라지고, 한 번 실패한 lazy 는 다시 그려도 계속 실패한다.
 *
 * `import("./X")` 는 부르는 자리에 글자 그대로 둔다 — chunk 를 나누는 근거다.
 */
import {
  lazy,
  useState,
  type ComponentProps,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from "react";

/** 받지 못한 chunk 를 다시 받는 길. */
export interface ChunkRecovery {
  /** 다시 받는다 — 실패하면 reject. */
  readonly retry: () => Promise<void>;
  /** 다음에 그리는 자리가 새로 받게 한다. */
  readonly forget: () => void;
  /** 어느 자리에서든 받으면 부른다 — 같은 부품의 자리가 함께 낫는다. */
  readonly subscribe: (listener: () => void) => () => void;
}

const failed = new Set<ChunkRecovery>();

/**
 * 한 자리의 「다시 시도」 가 성공했다 — 연결이 돌아왔으니 받지 못한 나머지도 다시 받는다. 알림 없이 받는 동안의 그림으로
 * 남은 자리 (끌기 · 행 손잡이) 는 이때 낫는다.
 */
export function retryFailedChunks(): void {
  const all = [...failed];
  failed.clear();
  for (const recovery of all)
    void recovery.retry().catch(() => failed.add(recovery));
}

/** chunk 를 받지 못했다. */
export class ChunkLoadError extends Error {
  readonly recovery: ChunkRecovery;
  constructor(cause: unknown, recovery: ChunkRecovery) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
    this.name = "ChunkLoadError";
    this.recovery = recovery;
    failed.add(recovery);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- 어떤 props 의 컴포넌트든 받는다 (`React.lazy` 와 같은 제약)
type AnyComponent = ComponentType<any>;

export type ChunkComponent<T extends AnyComponent> = ((
  props: ComponentProps<T>,
) => ReactNode) & {
  /** 미리 받는다 — 받은 뒤의 첫 렌더는 Suspense 를 거치지 않는다. 실패하면 다음 호출이 다시 받는다. */
  preload: () => Promise<void>;
};

export function chunkLazy<T extends AnyComponent>(
  loader: () => Promise<{ default: T }>,
): ChunkComponent<T> {
  let loaded: T | undefined;
  let pending: Promise<{ default: T }> | undefined;
  let current: LazyExoticComponent<T>;
  const waiting = new Set<() => void>();
  const load = () =>
    (pending ??= loader().then(
      (module) => {
        loaded = module.default;
        for (const recovered of [...waiting]) recovered();
        return module;
      },
      (cause: unknown) => {
        pending = undefined;
        throw cause;
      },
    ));
  const preload = () => load().then(() => undefined);
  const recovery: ChunkRecovery = {
    retry: preload,
    forget: () => renew(),
    subscribe: (listener) => {
      waiting.add(listener);
      return () => void waiting.delete(listener);
    },
  };
  const renew = () => {
    current = lazy(() =>
      load().catch((cause: unknown) => {
        throw new ChunkLoadError(cause, recovery);
      }),
    );
  };
  renew();

  function Chunk(props: ComponentProps<T>) {
    // (자리마다 mount 때 한 번 고른다. 이미 받은 모듈의 lazy 는 React 가 `Chunk` 를 다시 부르지 않고 lazy 로 commit 할 수 있어,
    //  렌더마다 고르면 다음 렌더에서 종류가 바뀌어 부품이 다시 mount 된다 — 상태 · 초점을 잃는다.)
    const [Part] = useState<AnyComponent>(() => loaded ?? current);
    return <Part {...props} />;
  }
  Chunk.preload = preload;
  return Chunk;
}

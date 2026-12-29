/**
 * 나눠 받는 부품 (`chunkLazy`) 의 자리 — `Suspense` 에 받기 실패를 더한다. `ChunkLoadError` 만 잡는다: 다른 렌더 오류와
 * Publish 의 설치 복구 오류 (`CatalogRuleNotInstalledError` …) 는 위의 경계로 그대로 올라간다.
 */
import { Component, Suspense, type ReactNode } from "react";
import { ChunkLoadError, retryFailedChunks } from "./chunkLazy";

export interface ChunkBoundaryProps {
  /** 받는 동안의 그림. */
  readonly fallback: ReactNode;
  /**
   * 받지 못했을 때의 그림. `"fallback"` = 받는 동안의 그림이 그대로 쓸 수 있는 그림이다 (끌기 없는 목록 · 기본 툴팁) —
   * 「불러오는 중」 이나 빈 자리에는 쓰지 않는다. `retry` 는 다시 받아 성공하면 내용을 그리고, 실패하면 reject 한다.
   */
  readonly failed: "fallback" | ((retry: () => Promise<void>) => ReactNode);
  readonly children?: ReactNode;
}

export class ChunkBoundary extends Component<
  ChunkBoundaryProps,
  { readonly failure: { readonly error: unknown } | null }
> {
  state: { readonly failure: { readonly error: unknown } | null } = {
    failure: null,
  };
  static getDerivedStateFromError(error: unknown) {
    return { failure: { error } };
  }
  private release: (() => void) | undefined;
  private left = false;
  componentDidMount() {
    // (숨겼다 다시 보인 자리 — React `Activity` — 도 새로 받는다.)
    if (this.left && this.state.failure) this.recovered();
    this.left = false;
  }
  componentDidCatch(error: unknown) {
    if (error instanceof ChunkLoadError)
      this.release = error.recovery.subscribe(this.recovered);
  }
  componentWillUnmount() {
    this.left = true;
    this.release?.();
    // (닫았다 다시 연 자리는 새로 받는다.)
    const error = this.state.failure?.error;
    if (error instanceof ChunkLoadError) error.recovery.forget();
  }
  private recovered = () => {
    this.release?.();
    this.setState({ failure: null });
  };
  private retry = async () => {
    const error = this.state.failure?.error;
    if (!(error instanceof ChunkLoadError)) return;
    await error.recovery.retry();
    this.recovered();
    retryFailedChunks();
  };
  render() {
    const { fallback, failed, children } = this.props;
    const { failure } = this.state;
    if (!failure) return <Suspense fallback={fallback}>{children}</Suspense>;
    if (!(failure.error instanceof ChunkLoadError)) throw failure.error;
    return failed === "fallback" ? fallback : failed(this.retry);
  }
}

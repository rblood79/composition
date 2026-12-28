import {
  useEffect,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import { createLazyModule } from "./lazyModule";

/**
 * 켠 것만 받는 그림 부품 한 묶음. `React.lazy` 가 아닌 까닭: 이미 받아 둔 묶음도 처음 그릴 때 Suspense 를 한 번 거쳐 React 가 0.3 초
 * 늦게 드러낸다 — 가리킴 표시는 바로 나와야 한다. 받지 못하면 부품만 없다 (`fallback`).
 */
export function createLazyParts<T extends object>(importer: () => Promise<T>) {
  const module = createLazyModule(importer);
  const request = () => void module.load().catch(() => {});
  const useParts = () =>
    useSyncExternalStore(
      module.subscribe,
      module.getSnapshot,
      module.getSnapshot,
    );
  return {
    request,
    part<K extends keyof T>(name: K, fallback?: (input: never) => ReactNode) {
      return (
        input: T[K] extends ComponentType<infer P> ? P & object : never,
      ) => {
        const Part = useParts()?.[name] as ComponentType<object> | undefined;
        useEffect(request, []);
        return Part ? (
          <Part {...(input as object)} />
        ) : (
          (fallback?.(input as never) ?? null)
        );
      };
    },
  };
}

import { webcrypto } from "node:crypto";

/**
 * `pool: "vmThreads"` (vitest.config.ts 의 `unit`) 은 jsdom 을 worker 마다 한 번 만들고 테스트 파일을
 * 그 window 를 전역으로 둔 vm context 에서 돌린다. Node 가 주는 전역 둘이 브라우저와 달라지는 곳만
 * 맞춘다 — 기본 pool (`unit-forks`) 에서는 둘 다 아무 일도 하지 않는다.
 *
 * 1. jsdom 의 `crypto` 에는 `subtle` 이 없다 (catalog library 해시가 `crypto.subtle.digest` 를 쓴다).
 * 2. `structuredClone` 은 Node 것이라 바깥 realm 의 `Object.prototype` 을 가진 값을 돌려준다 —
 *    `Object.getPrototypeOf(v) === Object.prototype` (catalog 값 검증) 이 거짓이 된다. 브라우저의
 *    `structuredClone` 은 부른 쪽 realm 의 객체를 준다. 결과의 plain object · Array · Map · Set · Date 를
 *    이 realm 의 prototype 으로 옮긴다.
 */
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: webcrypto,
  });
}

const probe = structuredClone({});
if (Object.getPrototypeOf(probe) !== Object.prototype) {
  const outer = {
    object: Object.getPrototypeOf(probe),
    array: Object.getPrototypeOf(structuredClone([])),
    map: Object.getPrototypeOf(structuredClone(new Map())),
    set: Object.getPrototypeOf(structuredClone(new Set())),
    date: Object.getPrototypeOf(structuredClone(new Date(0))),
  };
  const rehome = (value: unknown, seen: Set<unknown>): void => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    const proto = Object.getPrototypeOf(value);
    if (proto === outer.object) {
      Object.setPrototypeOf(value, Object.prototype);
      for (const child of Object.values(value)) rehome(child, seen);
    } else if (proto === outer.array) {
      Object.setPrototypeOf(value, Array.prototype);
      for (const child of value as unknown[]) rehome(child, seen);
    } else if (proto === outer.map) {
      Object.setPrototypeOf(value, Map.prototype);
      for (const [key, child] of value as Map<unknown, unknown>) {
        rehome(key, seen);
        rehome(child, seen);
      }
    } else if (proto === outer.set) {
      Object.setPrototypeOf(value, Set.prototype);
      for (const child of value as Set<unknown>) rehome(child, seen);
    } else if (proto === outer.date) {
      Object.setPrototypeOf(value, Date.prototype);
    }
  };
  const nodeClone = structuredClone;
  globalThis.structuredClone = ((
    value: unknown,
    options?: StructuredSerializeOptions,
  ) => {
    const out = nodeClone(value, options);
    rehome(out, new Set());
    return out;
  }) as typeof structuredClone;
}

/**
 * BYOK 키 보관 정책 (ADR-134 Phase 2, D10 / HC13).
 *
 * 기본은 **세션 메모리** 다 — 새로고침하면 사라진다. 브라우저 저장은 사용자가 한 번
 * 명시적으로 켠 경우에만 열리고 (`setPersistOptIn(true)`), 끄는 순간 저장돼 있던 값을
 * 함께 지운다.
 *
 * 환경변수는 읽지 않는다. `VITE_*` 는 번들에 문자열로 박히므로 그 자체가 HC13
 * 위반이다. 키는 사용자가 실행 중에 넣는 값이지 빌드 산출물이 아니다.
 *
 * 프로파일은 키의 **이름**(`credentialRef`)만 들고 다니고, 값은 여기서만 산다.
 *
 * 키는 **입력한 endpoint 의 origin 에 결속**된다 (ADR-346 리뷰 h5) — 저장도 조회도 `(이름, origin)` 한
 * 쌍으로만 한다. endpoint 주소 (포트 포함) 를 바꾸면 이전 키는 새 주소에 닿지 않고 다시 입력해야 한다.
 * origin 없이 저장돼 있던 옛 값은 어느 주소로도 조회되지 않는다 (변환하지 않는다).
 */

const PERSIST_OPT_IN_KEY = "composition.ai.byok.persist";
const KEY_PREFIX = "composition.ai.byok.";

/** 세션 메모리 — 기본 보관소. 키는 `이름@origin`. */
const memory = new Map<string, string>();

/**
 * endpoint 주소에서 키를 결속할 origin (스킴 · 호스트 · 포트). 주소가 아니거나 origin 이 없는 스킴
 * (`file:` 등) 이면 `null` — 그런 주소에는 키를 저장하지도 보내지도 않는다.
 */
export function keyOrigin(baseUrl: string): string | null {
  try {
    const { origin } = new URL(baseUrl);
    return origin === "null" ? null : origin;
  } catch {
    return null;
  }
}

const slot = (ref: string, origin: string) => `${ref}@${origin}`;

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    // 사생활 보호 모드 등에서 접근 자체가 throw 한다
    return null;
  }
}

function storedKeys(store: Storage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (key && key.startsWith(KEY_PREFIX) && key !== PERSIST_OPT_IN_KEY) {
      keys.push(key);
    }
  }
  return keys;
}

/** 사용자가 브라우저 저장을 켰는가. 기본 false. */
export function isPersistOptedIn(): boolean {
  return storage()?.getItem(PERSIST_OPT_IN_KEY) === "true";
}

/** 브라우저 저장 opt-in 토글. 끄면 저장돼 있던 키를 모두 지운다 (메모리는 유지). */
export function setPersistOptIn(enabled: boolean): void {
  const store = storage();
  if (!store) return;
  if (enabled) {
    store.setItem(PERSIST_OPT_IN_KEY, "true");
    return;
  }
  for (const key of storedKeys(store)) store.removeItem(key);
  store.removeItem(PERSIST_OPT_IN_KEY);
}

/**
 * 키 저장 — `origin` (`keyOrigin(baseUrl)`) 에 결속한다. `persist` 는 opt-in 이 켜져 있을 때만
 * 실제로 브라우저에 남는다 — opt-in 없이 persist 를 요청하면 메모리에만 둔다 (조용한 평문 저장 금지).
 */
export function setByokKey(
  ref: string,
  origin: string,
  value: string,
  options: { persist?: boolean } = {},
): void {
  memory.set(slot(ref, origin), value);
  if (!options.persist || !isPersistOptedIn()) return;
  storage()?.setItem(KEY_PREFIX + slot(ref, origin), value);
}

/** 이 origin 에 결속된 키만 — 메모리 우선, opt-in 된 경우에만 브라우저 저장소를 본다. */
export function getByokKey(ref: string, origin: string): string | undefined {
  const inMemory = memory.get(slot(ref, origin));
  if (inMemory) return inMemory;
  if (!isPersistOptedIn()) return undefined;
  return storage()?.getItem(KEY_PREFIX + slot(ref, origin)) ?? undefined;
}

/** 이 이름의 키가 결속된 origin 목록 — 주소를 바꾼 뒤 「다시 입력」 안내용. 값은 돌려주지 않는다. */
export function listByokOrigins(ref: string): string[] {
  const prefix = `${ref}@`;
  const origins = new Set<string>();
  for (const key of memory.keys()) {
    if (key.startsWith(prefix)) origins.add(key.slice(prefix.length));
  }
  const store = storage();
  if (store && isPersistOptedIn()) {
    for (const key of storedKeys(store)) {
      const name = key.slice(KEY_PREFIX.length);
      if (name.startsWith(prefix)) origins.add(name.slice(prefix.length));
    }
  }
  return [...origins];
}

/** 테스트·로그아웃용 — 메모리와 저장소를 모두 비운다. */
export function clearAllByokKeys(): void {
  memory.clear();
  const store = storage();
  if (!store) return;
  for (const key of storedKeys(store)) store.removeItem(key);
}

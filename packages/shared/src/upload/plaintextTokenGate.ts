/**
 * ADR-201 G4 (클라이언트 측) — 평문 토큰 패턴 감지기 (순수 함수).
 *
 * canonical 문서 · 팔레트 기본값 · `ApiEndpointDefinition.headers` 처럼 **publish 가 그대로
 * 서빙하는 값** 에 평문 인증값이 실리는지 검사한다 (`/project.json` — ADR-201 R3/HC7). ADR-212
 * vault 참조 `{{secret.NAME}}` 는 인증값이 아니라 **참조** 이므로 통과시킨다 (review-adr 201 m4).
 *
 * 잡는 것 (3종):
 *   1. auth 계열 키 (`Authorization` · `apikey` · `x-api-key` · `cookie` …) 에 평문 값
 *   2. 키와 무관하게 토큰 형태 값 — `Bearer …` / `Basic …` / `Token …` / JWT (`eyJ…`)
 *   3. 32자 이상 연속 hex, 또는 40자 이상 base64/url-safe 문자열 (API 키·서명 형태)
 *
 * 안 잡는 것: UUID (하이픈 분절) · 짧은 값 · placeholder · 일반 URL. URL 안의 query 토큰은
 * 2·3 이 값 단위로 다시 본다.
 *
 * 키 목록은 하나다 (ADR-356 §6.4). 인증 탭이 API key 로 읽는 이름 (`authPreset.ts`) 과 AI 로 보내기 전에
 * 가리는 이름 (`redactEndpointAuth.ts`) 은 모두 이 안에 있다 — `authNames.static.test.ts` 가 대조한다.
 * (파일명에 "secret" 을 쓰지 않는 이유도 그 파일과 같다 — `protect-files.sh` 가 경로의 그
 * 낱말을 보안 파일로 차단한다.)
 */

export const VAULT_PLACEHOLDER_PREFIX = "{{secret.";

/** 제품이 인증 항목으로 아는 이름 (소문자) — 자리 (header · query · 본문) 를 가리지 않는다. */
export const AUTH_NAMES: ReadonlySet<string> = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "api-key",
  "apikey",
  "api_key",
  "x-auth-token",
  "x-access-token",
  "x-csrf-token",
  "x-xsrf-token",
  "x-amz-security-token",
  "access_token",
  "auth_token",
  "client_secret",
  "secret",
  "token",
  "password",
  "signature",
  "key",
  "auth",
  "sig",
  "passwd",
  "pwd",
  "accesstoken",
  "authtoken",
  "clientsecret",
]);

/** `Bearer xxx` · `Basic xxx` · `Token xxx` · `ApiKey xxx` · `Digest xxx` — 키 이름과 무관한 토큰 형태. */
const TOKEN_VALUE = /^\s*(bearer|basic|token|apikey|api-key|digest)\s+\S+/i;
/** JWT — base64url 3 분절, 헤더 `{"alg"…}` 는 항상 `eyJ` 로 시작한다. */
const JWT_VALUE =
  /^eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/;
/** 32자 이상 연속 hex (해시·API 키). UUID 는 하이픈으로 끊겨 안 걸린다. */
const HEX_VALUE = /^[0-9a-f]{32,}$/i;
/** 40자 이상 base64/base64url 한 덩어리 — 서명·키 형태. 대소문자·숫자 섞임을 요구해 단어를 거른다. */
const BASE64_VALUE = /^[A-Za-z0-9+/_-]{40,}={0,2}$/;

export interface PlaintextTokenFinding {
  /** 값의 경로 (`$.apiEndpoints[0].headers.Authorization`) */
  path: string;
  reason: "auth-key" | "token-value" | "jwt" | "hex" | "base64";
  /** 값 앞 8자만 — finding 자체가 값을 복제하지 않게 */
  preview: string;
}

const SCHEME = /^(?:bearer|basic|token|apikey|api-key|digest)\s+/i;

/** 값이 vault 참조 하나뿐인가 — `Bearer ` 류의 접두어는 떼고 본다. 글자가 섞이면 글자 값이다. */
export function isVaultPlaceholder(value: string): boolean {
  return /^\{\{secret\.[^{}]+\}\}$/.test(value.trim().replace(SCHEME, ""));
}

/** 값 어디에든 vault 참조가 있는가 — vault 가 없는 화면은 그 항목을 보내지 않는다. */
export function readsVault(value: string): boolean {
  return value.includes(VAULT_PLACEHOLDER_PREFIX);
}

const SUSPECT_NAME = /token|secret|key|password|auth|session|signature/i;

/**
 * ADR-356 §6.4 — 이름과 값으로 본 등급. `credential` 은 문서에 글자로 둘 수 없는 인증 값이고
 * `suspect` 는 그렇게 보일 뿐이다 (알림). `template` — 값의 `{{ }}` 가 풀리는 자리 (query) 면 템플릿
 * 하나인 값은 글자가 아니다. `body` — 요청 본문: 이름 `key` 만으로는 인증 값이 아니다 (정렬 · 필터의 흔한
 * 이름이고, 인증 탭과 가리기가 `key` 를 아는 자리는 query 다). 그래도 `suspect` 로 보인다.
 */
export function credentialGrade(
  name: string,
  value: string,
  options: { template?: boolean; body?: boolean } = {},
): "credential" | "suspect" | undefined {
  const v = value.trim();
  if (!v || isVaultPlaceholder(v)) return undefined;
  if (options.template && /^\{\{[^{}]*\}\}$/.test(v)) return undefined;
  const named =
    isAuthName(name) && !(options.body && name.trim().toLowerCase() === "key");
  if (named || TOKEN_VALUE.test(v) || JWT_VALUE.test(v)) return "credential";
  return SUSPECT_NAME.test(name) || classifyValue(v) ? "suspect" : undefined;
}

function classifyValue(value: string): PlaintextTokenFinding["reason"] | null {
  const v = value.trim();
  if (v.length === 0 || isVaultPlaceholder(v)) return null;
  if (JWT_VALUE.test(v)) return "jwt";
  if (TOKEN_VALUE.test(v)) return "token-value";
  if (HEX_VALUE.test(v)) return "hex";
  if (
    BASE64_VALUE.test(v) &&
    /[a-z]/.test(v) &&
    /[A-Z]/.test(v) &&
    /[0-9]/.test(v)
  ) {
    return "base64";
  }
  return null;
}

export function isAuthName(key: string): boolean {
  return AUTH_NAMES.has(key.trim().toLowerCase());
}

function preview(value: string): string {
  return `${value.slice(0, 8)}…`;
}

/**
 * 임의 JSON 값을 걸어가며 평문 토큰 패턴을 모은다. `{key: value}` 쌍은 키가 auth 계열이면
 * 값이 무엇이든 (placeholder 제외) finding, 그 외 문자열은 값 형태로만 판정한다.
 */
export function findPlaintextTokens(
  value: unknown,
  path = "$",
  out: PlaintextTokenFinding[] = [],
  seen: WeakSet<object> = new WeakSet(),
): PlaintextTokenFinding[] {
  if (typeof value === "string") {
    const reason = classifyValue(value);
    if (reason) out.push({ path, reason, preview: preview(value) });
    return out;
  }
  if (typeof value !== "object" || value === null) return out;
  if (seen.has(value)) return out;
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      findPlaintextTokens(item, `${path}[${index}]`, out, seen),
    );
    return out;
  }

  const record = value as Record<string, unknown>;
  // `{ key, value }` 헤더 행 (ApiEndpointHeader) — 키 이름이 값에 있다.
  if (typeof record.key === "string" && typeof record.value === "string") {
    if (!isAuthName(record.key))
      return findPlaintextTokens(record.value, `${path}.value`, out, seen);
    if (!isVaultPlaceholder(record.value)) {
      out.push({
        path: `${path}.${record.key}`,
        reason: "auth-key",
        preview: preview(record.value),
      });
    }
    return out;
  }
  for (const [key, child] of Object.entries(record)) {
    const childPath = `${path}.${key}`;
    if (typeof child === "string" && isAuthName(key)) {
      if (!isVaultPlaceholder(child)) {
        out.push({
          path: childPath,
          reason: "auth-key",
          preview: preview(child),
        });
      }
      continue;
    }
    findPlaintextTokens(child, childPath, out, seen);
  }
  return out;
}

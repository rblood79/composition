/**
 * API URL → 표시 이름 — host 의 두 번째 레벨 라벨과 path 의 마지막 세그먼트 (`typicode · users`).
 * 사용자가 고칠 수 있는 기본값이다. (주소를 서버와 경로로 가르는 일은 `apiServer.ts` `pickApiServer`.)
 */
export function suggestApiName(input: string): string {
  const url = input.trim();
  try {
    const parsed = new URL(url);
    const hostParts = parsed.hostname.split(".").filter(Boolean);
    const host =
      hostParts.length >= 2 ? hostParts[hostParts.length - 2] : parsed.hostname;
    const segments = parsed.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1];
    return last ? `${host} · ${last}` : host;
  } catch {
    // (A path of the page's own origin: its last segment — never its query, which may hold a token.)
    const path = url.split(/[?#]/)[0]!;
    return path.split("/").filter(Boolean).at(-1) ?? path;
  }
}

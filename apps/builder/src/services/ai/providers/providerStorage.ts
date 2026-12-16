export function providerStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    // 사생활 보호 모드 등에서 접근 자체가 throw 한다
    return null;
  }
}

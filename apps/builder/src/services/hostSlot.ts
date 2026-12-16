/** 각 서비스마다 열린 Builder의 호스트 하나를 보관한다. */
export function createHostSlot<T>() {
  let current: T | null = null;
  return {
    get: () => current,
    set(host: T) {
      current = host;
      return () => {
        if (current === host) current = null;
      };
    },
  };
}

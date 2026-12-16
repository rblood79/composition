/** One pending dialog per channel. The caller defines the policy when no host is mounted. */
export function createPromptChannel<Request, Answer>(cancel: Answer) {
  type Listener = (request: Request | null) => void;
  const listeners = new Set<Listener>();
  let pending: { request: Request; resolve: (answer: Answer) => void } | null =
    null;
  function notify() {
    for (const listener of listeners) listener(pending?.request ?? null);
  }
  return {
    hasHost: () => listeners.size > 0,
    subscribe(listener: Listener) {
      listeners.add(listener);
      listener(pending?.request ?? null);
      return () => {
        listeners.delete(listener);
      };
    },
    request(request: Request) {
      pending?.resolve(cancel);
      const { promise, resolve } = Promise.withResolvers<Answer>();
      pending = { request, resolve };
      notify();
      return promise;
    },
    resolve(answer: Answer) {
      const previous = pending;
      pending = null;
      notify();
      previous?.resolve(answer);
    },
  };
}

export function createPanel(run, addUserMessage) {
  const requestRef = { current: null };

  async function submit(message) {
    if (requestRef.current) return;
    const request = new AbortController();
    requestRef.current = request;
    try {
      addUserMessage(message);
      await run(message, request.signal);
    } finally {
      if (requestRef.current === request) {
        requestRef.current = null;
      }
    }
  }

  function stop() {
    requestRef.current?.abort();
    requestRef.current = null;
  }

  return { submit, stop };
}

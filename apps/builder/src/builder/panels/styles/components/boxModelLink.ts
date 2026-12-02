let linked = false;
const listeners = new Set<() => void>();

export function getPaddingLinked(): boolean {
  return linked;
}

export function subscribePaddingLinked(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

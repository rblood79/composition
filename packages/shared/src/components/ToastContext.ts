import { createContext, useContext } from "react";
import type { ToastOptions } from "./Toast";

export interface ToastContextValue {
  /** Queues a toast (S2 `ToastQueue.<variant>`) — its key. */
  addToast: (options: ToastOptions) => string;
  removeToast: (id: string) => void;
  removeAllToasts: () => void;
}

/**
 * The app's toast queue (`ToastProvider`). (ADR-335 Phase 2: `ToastContext` is the placed Toast's
 * props context — RAC's naming; the queue's is this one.)
 */
export const ToastQueueContext = createContext<ToastContextValue | null>(null);

/**
 * useToast hook - Access toast functionality
 */
export function useToast() {
  const context = useContext(ToastQueueContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

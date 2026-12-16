/**
 * ADR-279 Decision 3a — the name a new component gets: Create component opens a small dialog
 * (the default name filled in — the node's name, else its type; Enter confirms, Escape cancels
 * with no step). The same request bus as the component impact dialog: the Builder mounts one
 * host (`ComponentNameDialogHost`); with no host (tests, the AI executor) the default name is
 * taken at once.
 */

import { createPromptChannel } from "../../services/promptChannel";
export interface ComponentNameRequest {
  defaultName: string;
}

const channel = createPromptChannel<ComponentNameRequest, string | null>(null);
export const subscribeComponentNameRequest = channel.subscribe;

/**
 * Ask for the component's name; `null` = cancelled. No host = the default name, at once (the
 * step runs synchronously — the shortcut, the AI executor and the tests see it right away).
 */
export function requestComponentName(
  request: ComponentNameRequest,
): string | Promise<string | null> {
  return channel.hasHost() ? channel.request(request) : request.defaultName;
}

/** The host's answer: the typed name (trimmed, non-empty) or `null` for cancel. */
export function resolveComponentNameRequest(name: string | null): void {
  channel.resolve(name?.trim() || null);
}

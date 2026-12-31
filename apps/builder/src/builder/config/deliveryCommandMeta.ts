/**
 * DELIVERY_COMMAND_META — `delivery.export` (ADR-356 §8): an agent asks for the delivery zip. Its own id axis,
 * as `designSystem.import` (ADR-345): it is no shortcut, and the shortcut table's gates (a key · the cap of
 * 40) stay as they are. The document does not change; a file goes to the author's computer, so the executor
 * asks first. A folder is written only by a person — the browser opens its picker from a press alone.
 */
import { OK, fail } from "./commandPreconditions";
import type { CommandMeta, PreconditionResult } from "./commandMeta";

export const DELIVERY_AGENT_COMMAND_ID = "delivery.export";
export type DeliveryAgentCommandId = typeof DELIVERY_AGENT_COMMAND_ID;

export const DELIVERY_COMMAND_META: Pick<
  CommandMeta,
  "mutation" | "undo" | "confirm"
> & {
  description: string;
  precondition: (read: { projectOpen: boolean }) => PreconditionResult;
} = {
  description:
    "Export the project as a delivery bundle: a zip of static files a customer's web server opens. It is checked first — an item that would not run there stops it",
  mutation: "none",
  undo: "none",
  confirm: true,
  precondition: (read) => (read.projectOpen ? OK : fail("no-project")),
};

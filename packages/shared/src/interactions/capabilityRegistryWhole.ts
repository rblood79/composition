/**
 * ADR-353 Phase 4 — `CAPABILITY_REGISTRY` whole, for what walks every type (the Builder · tests).
 * Its own module: making it reads every binding, which a Publish tab does not hold — a build that
 * names nothing here leaves it out. A reader of one type asks `capabilityEntryOf`.
 */
import { wholeCapabilityRegistry } from "./capabilityRegistry";

export const CAPABILITY_REGISTRY = wholeCapabilityRegistry();

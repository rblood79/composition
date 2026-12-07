/**
 * ADR-334 §5.1 · ADR-335 Phase 3 — the Gantt's slot names by context: the one list its provider
 * (`components/Gantt.tsx` `useGantt`) and Properties' slot lookup (`catalog/runtime/racSlot.ts`)
 * read. A leaf: the lookup reads it without the component's module.
 */
export const GANTT_SLOT_NAMES = {
  Button: ["today", "previous", "next", "zoomOut", "zoomIn", "addTask"],
  Heading: ["title"],
  Select: ["scale"],
} as const;

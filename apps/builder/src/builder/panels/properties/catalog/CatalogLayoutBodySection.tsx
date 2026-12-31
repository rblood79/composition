import { memo, useCallback, useMemo } from "react";
import {
  layoutContainerOf,
  layoutHasOtherMain,
} from "../../../../../../../packages/shared/src/catalog/commands";
import type { NodeId } from "../../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogAppliedPreset,
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
  catalogPresetLeftovers,
} from "../../../catalogRuntime/layoutPreset";
import {
  useCatalogSession,
  useCatalogStepReading,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { Section as PropertySection } from "../../../components/panel/Section";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import { LayoutPresetGrid } from "../editors/LayoutPresetSelector";
import { LayoutSlotsList } from "../editors/LayoutPresetSelector/LayoutSlotsSection";
import type {
  ExistingSlotInfo,
  PresetApplyMode,
} from "../editors/LayoutPresetSelector/types";

/**
 * ADR-248 Phase 4e-6-37: the old layout body editor over the catalog layout — on the body (the
 * template root) of a layout in the definition edit view, the Layout Preset grid (one step — a content area inside the layout takes the content presets; the
 * existing slots are rearranged by default, or replaced or merged) and the Slots list (a row selects the slot).
 */
export const CatalogLayoutBodySection = memo(function CatalogLayoutBodySection({
  nodeId,
}: {
  nodeId: NodeId;
}) {
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const breakpoint = useCatalogSession((state) => state.breakpoint);
  // Re-read on each step: where this node sits in a layout (the root = the frame, a Frame slot = a
  // content area) and its slots (name · node · child count); null = not a layout container.
  const reading = useCatalogStepReading(workspace, () => {
    const where = layoutContainerOf(graph, nodeId);
    return where
      ? {
          isRoot: where.isRoot,
          otherMain:
            !where.isRoot &&
            layoutHasOtherMain(graph, where.definitionId, nodeId),
          slots: catalogLayoutSlots(graph, nodeId),
        }
      : null;
  });
  const layoutSlots = reading?.slots ?? null;
  const slots = useMemo(() => layoutSlots ?? [], [layoutSlots]);
  const existing = useMemo<ExistingSlotInfo[]>(
    () =>
      slots.map((slot) => ({
        slotName: slot.slotName,
        elementId: slot.nodeId,
        hasChildren: slot.childCount > 0,
        childCount: slot.childCount,
      })),
    [slots],
  );
  const apply = useCallback(
    (
      presetKey: string,
      mode: PresetApplyMode,
      into?: Readonly<Record<string, string>>,
    ) => {
      const command = catalogLayoutPresetCommand(graph, {
        rootId: nodeId,
        presetKey,
        mode,
        into,
        newId: workspace.newId,
      });
      if (command) run(command);
    },
    [graph, nodeId, run, workspace],
  );
  const leftoversOf = useCallback(
    (presetKey: string) =>
      catalogPresetLeftovers(graph, { rootId: nodeId, presetKey }),
    [graph, nodeId],
  );
  const select = useCallback(
    (slotNodeId: string) => {
      const record = workspace.recordsOfNode(slotNodeId)[0];
      if (record) workspace.selectRecords([record]);
    },
    [workspace],
  );
  if (reading === null) return null;
  return (
    <>
      <PropertySection title="Layout preset">
        <LayoutPresetGrid
          breakpoint={breakpoint}
          existingSlots={existing}
          scope={reading.isRoot ? "frame" : "content"}
          currentPresetKey={catalogAppliedPreset(
            slots,
            reading.isRoot ? undefined : { otherMain: reading.otherMain },
          )}
          applyPreset={apply}
          leftoversOf={leftoversOf}
          isApplying={false}
        />
      </PropertySection>
      <LayoutSlotsList slots={existing} onSelect={select} />
    </>
  );
});

/**
 * ADR-352 Phase 4 (G4c) — a Chart's data file, connected or taken off in one step. The document holds the stored
 * file's reference only; its rows never enter it. Connecting drops the Chart's own connection and sample rows (one
 * source — `DATA_SOURCE_CONFLICT`) and points its roles at the file's columns; taking it off brings the origin's sample
 * back, with roles that read it.
 */
import type { ChartSourceColumn } from "@composition/rendering";
import {
  setFields,
  setWholeField,
} from "../../../../../packages/shared/src/catalog/commands";
import {
  stageOver,
  type CatalogCommand,
  type CatalogCommandPlan,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import type { EditTarget } from "../../../../../packages/shared/src/catalog/commands/context";
import type { AuthoredValue } from "../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingTarget } from "./dataBinding";
import { chartBindingRolesCommand } from "./chartRoleReconcile";

export function chartDataFileCommand(
  targets: readonly EditTarget[],
  /** The stored file (`asset:sha256-…`), or none to take it off. */
  ref: string | undefined,
  /** The file's columns — the document does not hold them. */
  columns: readonly ChartSourceColumn[] | undefined,
): CatalogCommand {
  return (reader) => {
    const stage = stageOver(reader);
    const ops: CatalogCommandPlan["ops"][number][] = [];
    let first: CatalogCommandPlan | undefined;
    const run = (command: CatalogCommand | undefined) => {
      if (!command) return;
      const plan = command(stage);
      stage.apply(plan.ops);
      ops.push(...plan.ops);
      first ??= plan;
    };
    const label = ref ? "Connect data file" : "Remove data file";
    run(
      setFields({
        targets,
        props: {
          dataAsset: ref
            ? { kind: "set", value: ref as AuthoredValue }
            : { kind: "remove" },
          ...(ref ? { data: { kind: "remove" as const } } : {}),
        },
        label,
      }),
    );
    for (const target of targets) {
      const owner = catalogBindingTarget(stage, target);
      if (owner.kind !== "node") continue;
      const entry = stage.getEntry(owner.id);
      if (ref && entry?.kind === "node" && entry.binding)
        run(
          setWholeField({
            targets: [owner],
            field: "binding",
            value: undefined,
            label,
          }),
        );
      run(
        chartBindingRolesCommand(
          stage,
          owner.id,
          undefined,
          ref ? columns : undefined,
        ),
      );
    }
    return { ...first!, ops };
  };
}

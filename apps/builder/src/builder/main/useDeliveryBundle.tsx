/** ADR-356 — the File menu's 「납품 묶음 내보내기」 dialog and the agent command's zip, over one export. */
import {
  Suspense,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ProjectContentV2 } from "@composition/shared/assets";
import type { NodeId } from "../../../../../packages/shared/src/catalog/document/types";
import { chunkLazy } from "../../../../../packages/shared/src/chunk/chunkLazy";
import type { AgentCommandHost } from "../../services/agent/agentCommandHost";
import type { BundleCheckTarget } from "../../lib/delivery/bundleChecks";
import { ENDPOINT, rawId } from "../catalogRuntime/catalogDataRead";
import type { CatalogDefinitionViewId } from "../catalogRuntime/session";
import type { CatalogWorkspace } from "../catalogRuntime/workspace";
import { useDataTableEditorStore } from "../panels/datatable/stores/dataTableEditorStore";

const DeliveryBundleDialog = chunkLazy(() => import("./DeliveryBundleDialog"));
const deliveryModule = () => import("./deliveryBundle");

/** Shows the element or the API an item names. */
function goTo(workspace: CatalogWorkspace, target: BundleCheckTarget): void {
  if (target.kind === "endpoint") {
    // (the Data panel knows an API by its store id)
    useDataTableEditorStore
      .getState()
      .openApiEditor(rawId(target.id, ENDPOINT));
    return;
  }
  const { graph } = workspace.runtime;
  let owner: string | undefined;
  for (
    let at: string | undefined = target.id;
    at && !owner;
    at = graph.ownerOf(at)
  ) {
    const kind = graph.getEntry(at)?.kind;
    if (kind === "page" || kind === "definition") owner = at;
  }
  if (owner && graph.getEntry(owner)?.kind === "definition")
    workspace.showDefinition(owner as CatalogDefinitionViewId);
  else if (owner)
    workspace.revealPage(owner as Parameters<typeof workspace.revealPage>[0]);
  const [record] = workspace.recordsOfNode(target.id as NodeId);
  if (record) workspace.selectRecords([record]);
}

export function useDeliveryBundle(options: {
  workspace: CatalogWorkspace | undefined;
  /** The open project's content, or `null` while it is not ready. */
  collectContent: () => ProjectContentV2 | null;
  save: (blob: Blob, name: string) => void;
  unavailable: () => void;
}): {
  openDelivery: () => void;
  exportDeliveryZip: NonNullable<AgentCommandHost["exportDelivery"]>;
  deliveryDialog: ReactNode;
} {
  const { workspace, collectContent, save, unavailable } = options;
  const [shown, setShown] = useState<{
    content: ProjectContentV2;
    workspace: CatalogWorkspace;
  } | null>(null);

  const openDelivery = () => {
    const content = collectContent();
    if (content && workspace) setShown({ content, workspace });
    else unavailable();
  };

  const exportDeliveryZip = useCallback(async () => {
    const content = collectContent();
    if (!content || !workspace)
      return { ok: false, status: "error", reason: "no-project" } as const;
    const { deliveryFileName, exportDelivery, prepareDelivery } =
      await deliveryModule();
    const prepared = await prepareDelivery(content, workspace);
    if (prepared.checks.blocked.length)
      return {
        ok: false,
        status: "error",
        reason: `blocked: ${prepared.checks.blocked.map(({ id }) => id).join(", ")}`,
      } as const;
    const { zip } = await exportDelivery(prepared);
    save(zip!, deliveryFileName(content.project.name));
    return { ok: true } as const;
  }, [collectContent, save, workspace]);

  const deliveryDialog = useMemo(
    () =>
      shown && (
        <Suspense fallback={null}>
          <DeliveryBundleDialog
            prepare={async () =>
              (await deliveryModule()).prepareDelivery(
                shown.content,
                shown.workspace,
              )
            }
            saveZip={(zip) =>
              void deliveryModule().then(({ deliveryFileName }) =>
                save(zip, deliveryFileName(shown.content.project.name)),
              )
            }
            onGo={(target) => {
              setShown(null);
              goTo(shown.workspace, target);
            }}
            onClose={() => setShown(null)}
          />
        </Suspense>
      ),
    [save, shown],
  );
  return { openDelivery, exportDeliveryZip, deliveryDialog };
}

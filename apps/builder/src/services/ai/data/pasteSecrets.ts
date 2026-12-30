/** ADR-356 §6.4 — the vault side of a pasted cURL's proposal (`buildPasteProposal`). */
import { useDataStore } from "../../../builder/stores/data";
import {
  getProjectSecrets,
  setSecret,
} from "../../../builder/panels/datatable/utils/secretVault";
import type { TakenSecret } from "../../../utils/data/vaultCredentials";

/** What the proposal reads of the project: its servers and the names the vault has. */
export async function pasteServerContext() {
  const { apiServers, currentProjectId } = useDataStore.getState();
  return {
    servers: [...apiServers.values()],
    secretNames: currentProjectId
      ? (await getProjectSecrets(currentProjectId)).keys()
      : [],
  };
}

/** Stores what the applied proposal took out of the cURL, for the address it was for. */
export async function storePasteSecrets(
  origin: string,
  secrets: readonly TakenSecret[],
): Promise<void> {
  const { currentProjectId } = useDataStore.getState();
  if (!currentProjectId) return;
  for (const { name, value } of secrets)
    await setSecret(currentProjectId, name, value, origin);
}

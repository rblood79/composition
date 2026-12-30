/**
 * ADR-356 §6.4 — what a pasted request (cURL · address) leaves in the document: references. Its
 * credentials go to the vault, saved for the address's origin.
 */
import {
  vaultCredentials,
  type TakenSecret,
} from "../../../../utils/data/vaultCredentials";
import { getProjectSecrets, setSecret } from "./secretVault";

/** An address's `user:password@` as the header it is sent as. */
function userinfoHeaders(address: string) {
  try {
    const { username, password } = new URL(address);
    if (!username) return [];
    const bytes = new TextEncoder().encode(
      `${decodeURIComponent(username)}:${decodeURIComponent(password)}`,
    );
    return [
      {
        key: "Authorization",
        value: `Basic ${btoa(String.fromCharCode(...bytes))}`,
        enabled: true,
      },
    ];
  } catch {
    return [];
  }
}

export async function readPastedRequest<
  T extends Parameters<typeof vaultCredentials>[0],
>(
  projectId: string,
  address: string,
  request: T,
  name: string,
  suspects = false,
) {
  const userinfo = userinfoHeaders(address);
  return vaultCredentials(
    userinfo.length
      ? {
          ...request,
          headers: [
            ...(request.headers ?? []).filter(
              (row) => row.key.trim().toLowerCase() !== "authorization",
            ),
            ...userinfo,
          ],
        }
      : request,
    { taken: (await getProjectSecrets(projectId)).keys(), name, suspects },
  );
}

export async function storeTakenSecrets(
  projectId: string,
  address: string,
  secrets: readonly TakenSecret[],
): Promise<void> {
  for (const { name, value } of secrets)
    await setSecret(projectId, name, value, address);
}

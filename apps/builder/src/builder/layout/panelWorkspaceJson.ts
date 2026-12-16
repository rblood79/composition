import type { PanelWorkspaceResult } from "./panelWorkspaceLayoutV2";
export function parseJson(raw: string): PanelWorkspaceResult<unknown> {
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, error: "Invalid JSON" };
  }
}

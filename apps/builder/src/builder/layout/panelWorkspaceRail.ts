import type { PanelId } from "../panels/core/types";
import type { PanelWorkspaceResult } from "./panelWorkspaceLayoutV2";
import type { PanelWorkspaceLayoutV4 } from "./panelWorkspaceLayoutV4";
export function failure(error: string): PanelWorkspaceResult<never> {
  return { ok: false, error };
}

export function railSideForPanel(
  layout: PanelWorkspaceLayoutV4,
  panelId: PanelId,
): "left" | "right" | "bottom" | null {
  for (const side of ["left", "right", "bottom"] as const) {
    if (layout.railOrder[side].includes(panelId)) return side;
  }
  return null;
}

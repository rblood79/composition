import type {
  ToolExecutionResult,
  ToolExecutor,
} from "../../../types/integrations/ai.types";
import { getProjectVariableDefinitions } from "../../../builder/stores/data";
import { readFormat } from "./listCollections";
import { getAiReadHost } from "../aiReadHost";

export type VariableOwnerSummary =
  | { kind: "project" }
  | { kind: "page"; pageId: string; pageTitle: string }
  | {
      kind: "element";
      elementId: string;
      elementType: string;
      pageId: string | null;
    };

export interface VariableSummary {
  id: string;
  name: string;
  type: string;
  owner: VariableOwnerSummary;
  usedBy: number;
}

export const listVariablesTool: ToolExecutor = {
  name: "list_variables",

  async execute(args): Promise<ToolExecutionResult> {
    try {
      const projectDefs = getProjectVariableDefinitions();
      // ADR-248 4e-5: the open Builder's page / element variables (use counts) — 4e-7: only the
      // read host (the old document's detailed usages are the old store host's).
      const all = getAiReadHost()?.variables(projectDefs) ?? [];
      return {
        success: true,
        data:
          readFormat(args) === "detailed"
            ? all
            : all.map(({ id, name, type, owner, usedBy }) => ({
                id,
                name,
                type,
                owner,
                usedBy,
              })),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  },
};

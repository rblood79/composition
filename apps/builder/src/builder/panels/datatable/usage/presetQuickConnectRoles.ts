import {
  dateAxisRoleAccepts,
  dateAxisRolesOf,
  type DateAxisComponent,
} from "../../../../../../../packages/shared/src/collections/dateAxisRoles";
import type { DataFieldId } from "../../../../../../../packages/shared/src/catalog/document/types";
import type { DataField } from "../../../../types/builder/data.types";

/** Only conventional, type-compatible fields become structural roles. Text/image templates
 * and Chart role reconciliation keep their existing consumers. */
export function presetQuickConnectRoles(
  component: string,
  schema: readonly DataField[],
): Record<string, DataFieldId> {
  const result: Record<string, DataFieldId> = {};
  const assign = (
    role: string,
    keys: readonly string[],
    accepts: (type: string) => boolean,
  ) => {
    for (const key of keys) {
      const field = schema.find(
        (field) => field.key === key && field.id && accepts(field.type),
      );
      if (field) {
        result[role] = `data:field:${field.id}` as DataFieldId;
        return;
      }
    }
  };
  if (["Table", "Tree", "SideNav", "Cascader", "Gantt"].includes(component)) {
    assign("parentId", ["parentId"], (type) =>
      ["string", "number", "reference"].includes(type),
    );
    assign("children", ["children"], (type) => type === "array");
  }
  if (["Timeline", "EventCalendar", "Gantt"].includes(component)) {
    const aliases: Readonly<Record<string, readonly string[]>> = {
      start: ["start", "startDate"],
      end: ["end", "endDate"],
      title: ["title", "name"],
      // Workflow status labels are not CSS colors (or Timeline state values).
      color: ["color"],
    };
    for (const role of dateAxisRolesOf(component as DateAxisComponent))
      assign(role, aliases[role] ?? [role], (type) =>
        dateAxisRoleAccepts(role, type),
      );
  }
  return result;
}

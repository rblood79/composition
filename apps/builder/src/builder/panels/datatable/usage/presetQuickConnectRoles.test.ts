import { describe, expect, it } from "vitest";
import { presetQuickConnectRoles } from "./presetQuickConnectRoles";
import type { DataField } from "../../../../types/builder/data.types";
const schema: DataField[] = [
  { id: "f-name", key: "name", type: "string" },
  { id: "f-start", key: "startDate", type: "date" },
  { id: "f-end", key: "endDate", type: "date" },
  {
    id: "f-parent",
    key: "parentId",
    type: "reference",
    reference: {
      collectionId: "tasks",
      keyField: "f-id",
      hierarchy: { name: "WBS", kind: "containment" },
    },
  },
  { id: "f-status", key: "status", type: "string" },
];
describe("preset quick connect structural roles", () => {
  it.each(["Gantt", "EventCalendar"])(
    "%s maps project dates and title",
    (type) => {
      expect(presetQuickConnectRoles(type, schema)).toMatchObject({
        start: "data:field:f-start",
        end: "data:field:f-end",
        title: "data:field:f-name",
      });
    },
  );
  it.each(["Timeline", "EventCalendar", "Gantt"])(
    "%s does not interpret localized workflow status as a color",
    (type) => {
      expect(presetQuickConnectRoles(type, schema)).not.toHaveProperty("color");
      expect(
        presetQuickConnectRoles(type, [
          ...schema,
          { id: "f-color", key: "color", type: "string" },
        ]),
      ).toHaveProperty("color", "data:field:f-color");
    },
  );
  it("Timeline only takes the roles it consumes", () => {
    expect(presetQuickConnectRoles("Timeline", schema)).not.toHaveProperty(
      "end",
    );
  });
  it.each(["Tree", "SideNav", "Cascader", "Table", "Gantt"])(
    "%s connects hierarchy",
    (type) => {
      expect(presetQuickConnectRoles(type, schema)).toHaveProperty(
        "parentId",
        "data:field:f-parent",
      );
    },
  );
  it.each([
    "ListBox",
    "GridList",
    "Select",
    "ComboBox",
    "Menu",
    "Breadcrumbs",
    "Chart",
  ])("%s leaves existing display/Chart fallback intact", (type) => {
    expect(presetQuickConnectRoles(type, schema)).toEqual({});
  });
  it("does not infer unrelated or wrong-type dates/hierarchy", () => {
    expect(
      presetQuickConnectRoles("Gantt", [
        { id: "a", key: "createdAt", type: "date" },
        { id: "b", key: "startDate", type: "string" },
        { id: "c", key: "parentId", type: "object" },
      ]),
    ).toEqual({});
  });
});

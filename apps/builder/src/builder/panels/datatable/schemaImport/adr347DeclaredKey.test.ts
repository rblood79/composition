/**
 * ADR-347 Decision 3 — the key a schema declares (`x-composition-key`, our export's — the key field's
 * property name) is the imported table's declared key; without it the name-like candidate as before.
 */
import { describe, expect, it } from "vitest";
import { fieldsToJsonSchema } from "../utils/fieldsToJsonSchema";
import { readSchemaDocument, schemaColumns } from "./schemaImport";

const columnsOf = (row: object) => {
  const doc = readSchemaDocument(
    JSON.stringify({
      openapi: "3.1.0",
      info: { title: "t", version: "1" },
      paths: {},
      components: { schemas: { Part: row } },
    }),
  );
  if ("error" in doc) throw new Error(doc.error);
  return schemaColumns(doc, doc.choices.find((c) => c.label === "Part")!.node);
};

describe("ADR-347 — the declared key on import", () => {
  it("our export's key comes back as the declared key (a code, not the `id`)", () => {
    const exported = fieldsToJsonSchema({
      name: "Parts",
      schema: [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-code", key: "code", type: "string" },
      ],
      keyField: "f-code",
    } as never);
    expect(exported["x-composition-key"]).toBe("code");
    const {
      title: _title,
      $schema: _schema,
      ...row
    } = exported as Record<string, unknown>;
    expect(columnsOf(row).declaredKey).toBe("code");
  });

  it("no declaration, or one naming no column, declares nothing", () => {
    const row = {
      type: "object",
      required: ["id"],
      properties: { id: { type: "string" } },
    };
    expect(columnsOf(row).declaredKey).toBeUndefined();
    expect(
      columnsOf({ ...row, "x-composition-key": "gone" }).declaredKey,
    ).toBeUndefined();
  });
});

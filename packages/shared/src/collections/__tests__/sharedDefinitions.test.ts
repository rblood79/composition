import { describe, it, expect } from "vitest";
import {
  sharedDefinitionSources,
  sharedDefinitionProblem,
} from "../sharedDefinitions";
describe("공유 정의", () => {
  it("단위와 선택지 변경을 전달하며 로컬 라벨은 보존한다", () => {
    const source = {
      id: "a",
      schema: [
        {
          id: "mass",
          key: "mass",
          type: "number",
          semantic: { name: "총중량" },
          unit: { text: "kg" },
        },
      ],
    };
    const consumer = {
      id: "b",
      schema: [
        {
          id: "weight",
          key: "weight",
          type: "number",
          label: "입고 중량",
          sharedDefinition: { collectionId: "a", fieldId: "mass" },
        },
      ],
    };
    const result = sharedDefinitionSources([source, consumer]);
    expect(result[1]?.schema?.[0]).toMatchObject({
      unit: { text: "kg" },
      label: "입고 중량",
    });
    expect(consumer.schema[0]).not.toHaveProperty("unit");
    source.schema[0]!.unit.text = "g";
    expect(
      sharedDefinitionSources([source, consumer])[1]?.schema?.[0],
    ).toMatchObject({ unit: { text: "g" } });
  });
  it("깨진 정의를 거절한다", () => {
    expect(
      sharedDefinitionProblem([
        {
          id: "a",
          schema: [
            {
              key: "x",
              sharedDefinition: { collectionId: "gone", fieldId: "x" },
            },
          ],
        },
      ])?.code,
    ).toBe("SHARED_DEFINITION_MISSING");
  });
  it("공유 정의 순환과 소비자 타입 변경을 거절한다", () => {
    expect(
      sharedDefinitionProblem([
        {
          id: "a",
          schema: [
            {
              id: "x",
              key: "x",
              type: "number",
              semantic: { name: "x" },
              sharedDefinition: { collectionId: "a", fieldId: "y" },
            },
            {
              id: "y",
              key: "y",
              type: "number",
              semantic: { name: "y" },
              sharedDefinition: { collectionId: "a", fieldId: "x" },
            },
          ],
        },
      ])?.code,
    ).toBe("SHARED_DEFINITION_CYCLE");
    expect(
      sharedDefinitionProblem([
        {
          id: "a",
          schema: [
            { id: "x", key: "x", type: "number", semantic: { name: "x" } },
            {
              id: "y",
              key: "y",
              type: "string",
              sharedDefinition: { collectionId: "a", fieldId: "x" },
            },
          ],
        },
      ])?.code,
    ).toBe("SHARED_DEFINITION_TYPE");
  });
});

describe("공유 정의 — 연결하는 필드의 모양", () => {
  const source = {
    id: "a",
    schema: [
      {
        id: "mass",
        key: "mass",
        type: "number",
        semantic: { name: "총중량" },
        unit: { text: "kg" },
      },
    ],
  };
  const link = { collectionId: "a", fieldId: "mass" };
  it.each([
    ["수식", { formula: "'x' * 2" }],
    ["참조", { reference: { collectionId: "a", keyField: "mass" } }],
    ["관련 행 집계", { rollup: { collectionId: "a" } }],
  ])("%s 필드는 정의를 가져올 수 없다", (_, shape) => {
    const consumer = {
      id: "b",
      schema: [
        { id: "w", key: "w", type: "number", sharedDefinition: link, ...shape },
      ],
    };
    expect(sharedDefinitionProblem([source, consumer as never])?.code).toBe(
      "SHARED_DEFINITION_SHAPE",
    );
  });
});

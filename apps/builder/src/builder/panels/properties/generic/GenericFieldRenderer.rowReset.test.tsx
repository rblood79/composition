// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ResolvedField } from "@composition/shared";
import { I18nProvider } from "@/i18n";
import type { ReactNode } from "react";
import {
  openStylesFixture,
  type StylesFixture,
} from "../../styles/__tests__/support/catalogStylesFixture";
import { GenericFieldRenderer } from "./GenericFieldRenderer";

vi.mock("../hooks/useOwnerCollectionColumns", async (importActual) => {
  const actual =
    await importActual<typeof import("../hooks/useOwnerCollectionColumns")>();
  return { ...actual, useOwnerCollectionFields: () => null };
});

const field = (
  key: string,
  label: string,
  baseValue: unknown,
  extra: Partial<ResolvedField> = {},
): ResolvedField => ({
  key,
  kind: "enum",
  label,
  section: "appearance",
  origin: "semantic",
  isOverridden: true,
  baseValue,
  currentValue: baseValue,
  options: [
    { value: "primary", label: "Primary" },
    { value: "accent", label: "Accent" },
  ],
  ...extra,
});

/** ADR-248 4e-9 C: a Button with these own props over the catalog Properties field value source. */
let fixture: StylesFixture;
const seed = async (props: Record<string, unknown>) => {
  fixture = await openStylesFixture([{ id: "btn", type: "Button", props }], {
    select: "btn",
  });
};

const renderFields = (fields: ResolvedField[], update = vi.fn()) => {
  const utils = render(
    <GenericFieldRenderer
      fields={fields}
      onSemanticUpdate={update}
      onStyleUpdate={vi.fn()}
      elementId={fixture.recordOf("btn")}
    />,
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider>{fixture.wrapper({ children })}</I18nProvider>
      ),
    },
  );
  return { ...utils, update };
};

// 행 끝 28 열 「기본값으로」 (2026-09-16) — 기본값이 있고 값이 다를 때만 선다.
describe("GenericFieldRenderer — 행 reset 액션", () => {
  afterEach(() => {
    cleanup();
  });

  it("LabeledValue의 타입과 값은 같은 세로 그룹을 쓰고 초기화는 행 끝에 둔다", async () => {
    await seed({ value: "Updated" });
    const { container } = renderFields([
      field("value", "Value", "Value", {
        kind: "labeled-value",
        section: "value",
        currentValue: "Updated",
        options: undefined,
      }),
    ]);
    const row = container.querySelector(".fieldset-row[data-wide]")!;
    expect(
      [
        ...row.querySelectorAll(":scope > .property-group > fieldset > legend"),
      ].map((legend) => legend.textContent),
    ).toEqual(["Value type", "Value"]);
    expect(row.querySelector(":scope > .actions-reset")).toBeTruthy();
  });

  it("값이 기본값과 같으면 액션이 없다", async () => {
    await seed({ variant: "primary" });
    const { container } = renderFields([
      field("variant", "Variant", "primary"),
    ]);
    expect(container.querySelector(".actions-reset")).toBeNull();
  });

  it("기본값이 없는 필드는 값이 있어도 대상이 아니다", async () => {
    await seed({ children: "Hello" });
    const { container } = renderFields([
      field("children", "Text", undefined, {
        kind: "string",
        options: undefined,
      }),
    ]);
    expect(container.querySelector(".actions-reset")).toBeNull();
  });

  it("값이 다르면 서고, 누르면 기본값을 쓴다", async () => {
    await seed({ variant: "accent" });
    const { container, update } = renderFields([
      field("variant", "Variant", "primary"),
    ]);
    const button = screen.getByRole("button", {
      name: "Reset Variant to default",
    });
    expect(container.querySelector(".fieldset-row .actions-reset")).toContain(
      button,
    );
    fireEvent.click(button);
    expect(update).toHaveBeenCalledWith("variant", "primary");
  });

  it("반폭 두 필드 행은 바뀐 필드만 이름에 싣고 그것만 되돌린다", async () => {
    await seed({ variant: "accent", size: "M" });
    const { update } = renderFields([
      field("variant", "Variant", "primary", { kind: "variant" }),
      field("size", "Size", "md", {
        kind: "size",
        options: [
          { value: "sm", label: "S" },
          { value: "md", label: "M" },
        ],
      }),
    ]);
    fireEvent.click(
      screen.getByRole("button", { name: "Reset Variant to default" }),
    );
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith("variant", "primary");
  });

  // ADR-359 결정 10 — 기준값과 같은 값을 직접 적으면 계약의 `isStated` 만 바뀐다 (값 · 기준값은 그대로).
  it("기준값과 같은 값을 직접 적으면 액션이 서고, 누르면 지운다", async () => {
    await seed({ variant: "primary" });
    const reset = vi.fn();
    const update = vi.fn();
    const view = (isStated: boolean) => (
      <GenericFieldRenderer
        fields={[field("variant", "Variant", "primary", { isStated })]}
        onSemanticUpdate={update}
        onSemanticReset={reset}
        onStyleUpdate={vi.fn()}
        elementId={fixture.recordOf("btn")}
      />
    );
    const { rerender, container } = render(view(false), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider>{fixture.wrapper({ children })}</I18nProvider>
      ),
    });
    expect(container.querySelector(".actions-reset")).toBeNull();
    rerender(view(true));
    fireEvent.click(
      screen.getByRole("button", { name: "Reset Variant to default" }),
    );
    expect(reset).toHaveBeenCalledWith("variant", "primary");
    expect(update).not.toHaveBeenCalled();
  });
});

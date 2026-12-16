// @vitest-environment jsdom
import { I18nProvider } from "../../../i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  requestEditingSemanticsDetachConfirmation,
  requestEditingSemanticsImpactConfirmation,
  resolveEditingSemanticsImpactConfirmation,
} from "../../utils/editingSemanticsImpactConfirmation";
import { EditingSemanticsImpactDialogHost } from "./EditingSemanticsImpactDialog";

function requestImpact() {
  return requestEditingSemanticsImpactConfirmation({
    countDurationMs: 2.4,
    impactedInstanceIds: ["instance-a", "instance-b"],
    instanceCount: 2,
    originId: "origin",
    originLabel: "Button",
  });
}

describe("EditingSemanticsImpactDialogHost", () => {
  afterEach(() => {
    resolveEditingSemanticsImpactConfirmation(false);
    cleanup();
  });

  it("keeps the host idle without a translation subscription until asked", () => {
    const { container } = render(<EditingSemanticsImpactDialogHost />);
    expect(container.childElementCount).toBe(0);
  });

  it("shows the affected instance count and cancellation action in Korean", async () => {
    render(
      <I18nProvider initialLocale="ko-KR">
        <EditingSemanticsImpactDialogHost />
      </I18nProvider>,
    );
    const result = requestImpact();
    expect(await screen.findByText("인스턴스 2개")).toBeTruthy();
    expect(screen.getByLabelText("영향받는 인스턴스")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    await expect(result).resolves.toBe(false);
  });

  it("resolves false when cancelled", async () => {
    render(<EditingSemanticsImpactDialogHost />, { wrapper: I18nProvider });

    const result = requestImpact();
    expect(await screen.findByText("Component impact")).toBeTruthy();
    expect(screen.getByText("2 instances")).toBeTruthy();
    expect(screen.getByLabelText("Affected instances")).toBeTruthy();
    expect(screen.getByText("instance-a")).toBeTruthy();
    expect(screen.getByText("instance-b")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await expect(result).resolves.toBe(false);
  });

  it("resolves true when continued", async () => {
    render(<EditingSemanticsImpactDialogHost />, { wrapper: I18nProvider });

    const result = requestImpact();
    expect(await screen.findByText("Component impact")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await expect(result).resolves.toBe(true);
  });

  it("caps the affected instance preview list", async () => {
    render(<EditingSemanticsImpactDialogHost />, { wrapper: I18nProvider });

    const result = requestEditingSemanticsImpactConfirmation({
      countDurationMs: 3.1,
      impactedInstanceIds: Array.from(
        { length: 8 },
        (_, index) => `instance-${index}`,
      ),
      instanceCount: 8,
      originId: "origin",
      originLabel: "Button",
    });

    expect(await screen.findByText("instance-0")).toBeTruthy();
    expect(screen.getByText("instance-4")).toBeTruthy();
    expect(screen.queryByText("instance-5")).toBeNull();
    expect(screen.getByText("+3 more")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await expect(result).resolves.toBe(true);
  });

  it("renders detach warning copy", async () => {
    render(<EditingSemanticsImpactDialogHost />, { wrapper: I18nProvider });

    const result = requestEditingSemanticsDetachConfirmation({
      instanceId: "instance-a",
      instanceLabel: "Primary button instance",
      originLabel: "Primary button",
    });

    expect(await screen.findByText("Detach instance")).toBeTruthy();
    expect(screen.getByText("Primary button instance")).toBeTruthy();
    expect(
      screen.getByText(/will turn it into a standalone element/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await expect(result).resolves.toBe(true);
  });
});

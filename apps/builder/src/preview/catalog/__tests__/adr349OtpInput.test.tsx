import { act, fireEvent, within } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  moveNodes,
  setHtmlId,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogOtpInputShapes } from "../../../builder/catalogRuntime/otpInputShapes";
import { getPaletteItems } from "../../../builder/panels/components/paletteItems";
import { openAdr280Preview } from "./support/adr280Harness";

it("registers OTP Input and uses one RAC field for a six-digit code", async () => {
  expect(
    getPaletteItems().find((item) => item.type === "OtpInput"),
  ).toBeTruthy();
  const h = await openAdr280Preview(["Form", "OtpInput"]);
  try {
    const [formId, otpId] = h.ids;
    h.workspace.execute(
      moveNodes({
        ids: [otpId!],
        parent: { kind: "node", id: formId! },
        newId: h.workspace.newId,
      }),
    );
    h.flush();
    h.declare(otpId!, { name: "code", isRequired: true });
    const form = h.element(formId!) as HTMLFormElement;
    const root = h.element(otpId!)!;
    const field = within(root).getByRole<HTMLInputElement>("textbox", {
      name: "One-time code",
    });
    expect(root.querySelectorAll("input")).toHaveLength(1);
    expect(field.autocomplete).toBe("one-time-code");
    expect(field.inputMode).toBe("numeric");
    expect(field.maxLength).toBe(6);
    expect(field.checkValidity()).toBe(false);

    fireEvent.change(field, { target: { value: "0012a" } });
    expect(field.value).toBe("0012");
    expect(field.checkValidity()).toBe(false);
    fireEvent.change(field, { target: { value: "0012349" } });
    expect(field.value).toBe("001234");
    expect(field.checkValidity()).toBe(true);
    expect(new FormData(form).get("code")).toBe("001234");

    const cells = root.querySelectorAll("[data-otp-cell]");
    expect(cells).toHaveLength(6);
    expect(cells[0]?.parentElement?.getAttribute("aria-hidden")).toBe("true");
    expect([...cells].map((cell) => cell.textContent).join("")).toBe("001234");

    act(() => form.reset());
    expect(field.value).toBe("");
    expect([...cells].map((cell) => cell.textContent).join("")).toBe("");
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("projects the authored code through the same six Canvas and Preview cells", async () => {
  const h = await openAdr280Preview(["OtpInput"]);
  try {
    const [id] = h.ids;
    h.declare(id!, { value: "004201" });
    const root = h.element(id!)!;
    expect(root.querySelector("input")?.value).toBe("004201");
    expect(
      [...root.querySelectorAll("[data-otp-cell]")]
        .map((cell) => cell.textContent)
        .join(""),
    ).toBe("004201");

    const authored = [...h.workspace.root.canvasInputs.values()].find(
      (node) => h.workspace.root.typeOf(node) === "Input",
    )!;
    expect(authored.derivedProps?._otpCode).toBe("004201");
    const shapes = catalogOtpInputShapes(
      { width: 212, height: 32 },
      String(authored.derivedProps?._otpCode),
      false,
    );
    expect(shapes.filter((shape) => shape.type === "border")).toHaveLength(6);
    expect(
      shapes
        .filter((shape) => shape.type === "text")
        .map((shape) => shape.text)
        .join(""),
    ).toBe("004201");
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("retains mixed-case recovery codes and projects authored lengths in DOM and Canvas", async () => {
  const h = await openAdr280Preview(["OtpInput"]);
  try {
    const [id] = h.ids;
    h.declare(id!, { value: "0a1B", maxLength: 4, pattern: "alphanumeric" });
    const root = h.element(id!)!;
    const input = within(root).getByRole<HTMLInputElement>("textbox");
    expect(input.inputMode).toBe("text");
    expect(input.value).toBe("0a1B");
    expect(input.maxLength).toBe(4);
    expect(root.querySelectorAll("[data-otp-cell]")).toHaveLength(4);
    const record = [...h.workspace.root.canvasInputs.values()].find(
      (node) => h.workspace.root.typeOf(node) === "Input",
    );
    expect(record?.derivedProps).toMatchObject({
      _otpCode: "0a1B",
      _otpLength: 4,
    });
    expect(record?.fillLayout?.width).toBe("140px");
    fireEvent.change(input, { target: { value: "0X-y2Z" } });
    expect(input.value).toBe("0Xy2");
    expect(input.checkValidity()).toBe(true);
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("filters a custom character class and registers with an external form", async () => {
  const h = await openAdr280Preview(["Form", "OtpInput"]);
  try {
    const [formId, id] = h.ids;
    h.workspace.execute(setHtmlId({ id: formId!, htmlId: "verification" }));
    h.flush();
    h.declare(id!, {
      form: "verification",
      name: "recovery",
      value: "Ab",
      maxLength: 4,
      pattern: "custom",
      customPattern: "[A-Fa-f0-9]",
      inputMode: "none",
      autoComplete: "off",
      textAlign: "end",
    });
    const form = h.element(formId!) as HTMLFormElement;
    const input = within(h.element(id!)!).getByRole<HTMLInputElement>(
      "textbox",
    );
    expect(form.contains(input)).toBe(false);
    expect(input.form).toBe(form);
    expect(input.value).toBe("Ab");
    expect(input.inputMode).toBe("none");
    expect(input.autocomplete).toBe("off");
    expect(input.style.textAlign).toBe("end");
    expect(input.validity.patternMismatch).toBe(true);
    fireEvent.change(input, { target: { value: "0Af-?X2" } });
    expect(input.value).toBe("0Af2");
    expect(input.checkValidity()).toBe(true);
    expect(new FormData(form).get("recovery")).toBe("0Af2");
    act(() => input.focus());
    input.setSelectionRange(0, 4);
    fireEvent.paste(input, { clipboardData: { getData: () => "A-F?01" } });
    expect(input.value).toBe("AF01");
    act(() => form.reset());
    expect(input.value).toBe("Ab");
    input.setSelectionRange(2, 2);
    fireEvent.select(input);
    expect(rootCaretIndex(input)).toBe(2);
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

function rootCaretIndex(input: HTMLInputElement) {
  const control = input.closest("[data-otp-control]")!;
  return [...control.querySelectorAll("[data-otp-cell]")].findIndex((cell) =>
    cell.hasAttribute("data-otp-caret"),
  );
}

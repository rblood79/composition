import { act, fireEvent, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { moveNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { getPaletteItems } from "../../../builder/panels/components/paletteItems";
import { openAdr280Preview } from "./support/adr280Harness";

/** A password field is a TextField whose `type` is password — there is no palette item or type of its own. */
const asPassword = (
  h: Awaited<ReturnType<typeof openAdr280Preview>>,
  id: string,
) =>
  h.declare(id as never, {
    type: "password",
    label: "Password",
    autoComplete: "current-password",
  });

it("offers no password input of its own — only the TextField", () => {
  const types = getPaletteItems().map((item) => item.type);
  expect(types).toContain("TextField");
  expect(types).not.toContain("PasswordInput");
});

it("keeps native form submission and reset when the password is visible", async () => {
  const h = await openAdr280Preview(["Form", "TextField"]);
  try {
    const [formId, passwordId] = h.ids;
    h.workspace.execute(
      moveNodes({
        ids: [passwordId!],
        parent: { kind: "node", id: formId! },
        newId: h.workspace.newId,
      }),
    );
    h.flush();
    asPassword(h, passwordId!);
    h.declare(passwordId!, { name: "password" });
    const form = h.element(formId!) as HTMLFormElement;
    const field = h.element(passwordId!)!;
    const input = field.querySelector("input")!;

    fireEvent.change(input, { target: { value: "valid-secret" } });
    fireEvent.click(
      within(field).getByRole("button", { name: "Show password" }),
    );
    expect(input.type).toBe("text");
    expect(new FormData(form).get("password")).toBe("valid-secret");

    act(() => form.reset());
    expect(input.type).toBe("password");
    expect(input.value).toBe("");
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

it("toggles the same password input without submitting, exchanging values, or changing the authored type", async () => {
  const h = await openAdr280Preview(["TextField", "TextField", "TextField"]);
  try {
    asPassword(h, h.ids[0]!);
    asPassword(h, h.ids[1]!);
    const first = h.element(h.ids[0]!)!;
    const second = h.element(h.ids[1]!)!;
    const plain = h.element(h.ids[2]!)!;
    const input = first.querySelector("input")!;
    const other = second.querySelector("input")!;

    expect(input.type).toBe("password");
    expect(input.autocomplete).toBe("current-password");
    expect(within(first).getByLabelText("Password")).toBe(input);
    expect(other.type).toBe("password");
    expect(plain.querySelector("input")?.type).toBe("text");
    expect(plain.querySelector("button")).toBeNull();

    fireEvent.change(input, { target: { value: "first" } });
    fireEvent.change(other, { target: { value: "second" } });
    const show = within(first).getByRole("button", { name: "Show password" });
    expect(show.getAttribute("type")).toBe("button");
    // The glyph names the action: eye while hidden, eye-off while shown.
    expect(show.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe(
      "eye",
    );
    fireEvent.click(show);
    expect(
      within(first)
        .getByRole("button", { name: "Hide password" })
        .querySelector("[data-icon]")
        ?.getAttribute("data-icon"),
    ).toBe("eye-off");
    expect(
      within(second)
        .getByRole("button", { name: "Show password" })
        .querySelector("[data-icon]")
        ?.getAttribute("data-icon"),
    ).toBe("eye");
    expect(first.querySelector("input")).toBe(input);
    expect(input.type).toBe("text");
    expect(input.value).toBe("first");
    expect(other.type).toBe("password");
    expect(other.value).toBe("second");

    fireEvent.click(
      within(first).getByRole("button", { name: "Hide password" }),
    );
    expect(first.querySelector("input")).toBe(input);
    expect(input.type).toBe("password");
    expect(input.value).toBe("first");

    h.declare(h.ids[0]!, { isDisabled: true });
    expect(input.disabled).toBe(true);
    expect(
      within(first).getByRole<HTMLButtonElement>("button", {
        name: "Show password",
      }).disabled,
    ).toBe(true);
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});

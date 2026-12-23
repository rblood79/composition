// @vitest-environment jsdom
/**
 * A fieldset's legend names the group, not the text control inside it — an `<input>` with no name
 * of its own is an axe `label` violation (critical). The legend names such a control too
 * (2026-12-23 — the API editor's Auth tab · the field settings · the row form, found by
 * `adr212-p7-a11y-live.mjs`).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { Input } from "react-aria-components/Input";
import { TextArea } from "react-aria-components/TextArea";
import { TextField } from "react-aria-components/TextField";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PropertyFieldset } from "./PropertyFieldset";
import { PropertyInput } from "./PropertyInput";

afterEach(cleanup);

describe("PropertyFieldset — the legend names the text control inside", () => {
  it("an Input · a TextArea with no name of their own", () => {
    render(
      <>
        <PropertyFieldset legend="Key name">
          <Input className="react-aria-Input" />
        </PropertyFieldset>
        <PropertyFieldset legend="Formula">
          <TextArea className="react-aria-TextArea" />
        </PropertyFieldset>
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Key name" }).tagName).toBe(
      "INPUT",
    );
    expect(screen.getByRole("textbox", { name: "Formula" }).tagName).toBe(
      "TEXTAREA",
    );
  });

  it("the legend not shown (suffix · hidden) names it the same", () => {
    render(
      <>
        <PropertyFieldset legend="Width" labelMode="suffix">
          <Input className="react-aria-Input" />
        </PropertyFieldset>
        <PropertyFieldset legend="Height" labelMode="hidden">
          <Input className="react-aria-Input" />
        </PropertyFieldset>
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Width" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Height" })).toBeTruthy();
  });

  it("a control's own name · a field of its own inside come first", () => {
    render(
      <>
        <PropertyFieldset legend="Secret">
          <Input className="react-aria-Input" aria-label="Value" />
        </PropertyFieldset>
        <PropertyFieldset legend="Outer">
          <TextField aria-label="Inner">
            <Input className="react-aria-Input" />
          </TextField>
        </PropertyFieldset>
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Value" })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Secret" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "Inner" })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Outer" })).toBeNull();
  });

  it("PropertyInput — one line · several lines", () => {
    render(
      <>
        <PropertyInput label="Secret name" value="A" onChange={vi.fn()} />
        <PropertyInput label="Note" value="B" onChange={vi.fn()} multiline />
      </>,
    );
    expect(
      (screen.getByRole("textbox", { name: "Secret name" }) as HTMLInputElement)
        .value,
    ).toBe("A");
    expect(screen.getByRole("textbox", { name: "Note" }).tagName).toBe(
      "TEXTAREA",
    );
  });
});

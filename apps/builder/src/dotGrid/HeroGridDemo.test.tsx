// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "../i18n";
import { HeroGridDemo } from "./HeroGridDemo";

afterEach(cleanup);

it("drives the actual grid from the demo and shares persisted settings across remounts", () => {
  const { container, unmount } = render(
    <I18nProvider initialLocale="en-US">
      <HeroGridDemo />
    </I18nProvider>,
  );
  const grid = container.querySelector<HTMLElement>("[data-grid-mode]")!;
  expect(grid.dataset.gridMode).toBe("dots");
  for (const name of ["Lines", "Mesh"]) {
    fireEvent.click(screen.getByRole("radio", { name }));
    expect(grid.dataset.gridMode).toBe(name.toLowerCase());
  }
  const slider = screen.getByRole("slider", { name: "Strength" });
  fireEvent.change(slider, { target: { value: "38" } });
  expect(screen.getByRole("status").textContent).toBe("38");
  expect(
    JSON.parse(localStorage.getItem("composition-ui")!).state,
  ).toMatchObject({ gridMode: "mesh", gridStrength: 38 });
  unmount();
  render(
    <I18nProvider initialLocale="en-US">
      <HeroGridDemo />
    </I18nProvider>,
  );
  expect(
    screen.getByRole("radio", { name: "Mesh" }).getAttribute("aria-checked"),
  ).toBe("true");
  expect(screen.getByRole("status").textContent).toBe("38");
});

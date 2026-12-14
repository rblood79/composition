// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { useUiStore } from "./stores/uiStore";

vi.mock("./dotGrid/HeroGridDemo", () => ({ HeroGridDemo: () => null }));
afterEach(() => {
  cleanup();
  localStorage.removeItem("theme");
  vi.unstubAllGlobals();
});
it("uses the shared theme preference and follows changes including system mode", () => {
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  localStorage.setItem("theme", "light");
  useUiStore.setState({ themeMode: "dark" });
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  expect(document.documentElement.dataset.builderTheme).toBe("dark");
  act(() => useUiStore.getState().setThemeMode("light"));
  expect(document.documentElement.dataset.builderTheme).toBe("light");
  act(() => useUiStore.getState().setThemeMode("auto"));
  act(() => {
    media.matches = true;
    media.dispatchEvent(Object.assign(new Event("change"), { matches: true }));
  });
  expect(document.documentElement.dataset.builderTheme).toBe("dark");
});

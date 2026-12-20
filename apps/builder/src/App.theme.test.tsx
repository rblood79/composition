// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { I18nProvider, getStoredLocale, loadLocaleMessages } from "./i18n";
import { useUiStore } from "./stores/uiStore";

vi.mock("./dotGrid/HeroGridDemo", () => ({ HeroGridDemo: () => null }));
afterEach(() => {
  cleanup();
  localStorage.removeItem("theme");
  vi.unstubAllGlobals();
});
it("uses the shared theme preference and follows changes including system mode", async () => {
  // (main.tsx renders the landing route inside the provider, its messages loaded first.)
  await loadLocaleMessages(getStoredLocale());
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  localStorage.setItem("theme", "light");
  useUiStore.setState({ themeMode: "dark" });
  render(
    <I18nProvider>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </I18nProvider>,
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

// @vitest-environment jsdom
/**
 * ADR-356 결정 17 · R17 — a delivered folder's page (the mark in its entry HTML) opens the project beside it
 * and nothing else: `?project=` is not read, and no screen offers a file to pick or drop. The browser run
 * (`apps/builder/scripts/adr356-publish-live.mjs`) sees the same from the first request on.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  BUNDLE_MARK,
  isDeliveredBundle,
  publishedProjectSource,
} from "../catalogProject";

describe("무엇을 여는가", () => {
  it("표시가 없으면 ?project= 를, 없으면 진입 문서 옆의 프로젝트를 연다", () => {
    expect(publishedProjectSource("?project=/x.json", false)).toBe("/x.json");
    expect(publishedProjectSource("", false)).toBe("project/manifest.json");
  });

  it("표시가 있으면 ?project= 를 읽지 않는다", () => {
    for (const search of [
      "?project=https://outside.example/manifest.json",
      "?project=blob:x",
      "",
    ])
      expect(publishedProjectSource(search, true)).toBe(
        "project/manifest.json",
      );
  });
});

describe("앱", () => {
  let root: Root;
  let host: HTMLElement;
  const requested: string[] = [];

  beforeEach(() => {
    requested.length = 0;
    vi.stubGlobal("fetch", (url: string) => {
      requested.push(String(url));
      return Promise.resolve(new Response("not found", { status: 404 }));
    });
    history.replaceState(null, "", "/a/b/?project=https://outside.example/m");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    document.head.querySelector(`meta[name="${BUNDLE_MARK}"]`)?.remove();
    history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
  });
  const show = async () => {
    await act(async () => root.render(<App />));
    await vi.waitFor(() =>
      expect(
        host.querySelector(".publish-error, .publish-upload"),
      ).toBeTruthy(),
    );
  };

  it("묶음: 묶음의 주소만 요청하고, 프로젝트가 없으면 사유만 보인다", async () => {
    const mark = document.createElement("meta");
    mark.name = BUNDLE_MARK;
    mark.content = "1";
    document.head.append(mark);
    expect(isDeliveredBundle()).toBe(true);
    await show();
    expect([...requested].sort()).toEqual([
      `${location.origin}/a/b/config.json`,
      `${location.origin}/a/b/project/manifest.json`,
    ]);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      "project/manifest.json",
    );
    expect(
      host.querySelector('input[type="file"], .publish-upload'),
    ).toBeNull();
  });

  it("표시가 없는 화면은 지금처럼 그 주소를 열고, 실패하면 파일을 고르게 한다", async () => {
    await show();
    expect(requested).toEqual(["https://outside.example/m"]);
    expect(host.querySelector('input[type="file"]')).toBeTruthy();
  });
});

// @vitest-environment jsdom
/** 언어 파일을 받지 못해도 앱은 다른 언어로 열린다 — 하나도 못 받으면 알림과 새로고침 (수정 전: 요청이 100 번 되풀이된 뒤 빈 화면). */
import { beforeEach, describe, expect, it, vi } from "vitest";

const offline = () => {
  throw new Error("offline");
};

describe("시작 언어", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doUnmock("./messages/en-US");
    vi.doUnmock("./messages/ko-KR");
  });
  const boot = async (stored: "en-US" | "ko-KR") => {
    const locales = await import("./locales");
    locales.setStoredLocale(stored);
    return import("./loadMessages");
  };

  it("저장한 언어를 받으면 그 언어로 연다", async () => {
    const { loadBootLocale, translateStored } = await boot("ko-KR");
    expect(await loadBootLocale()).toBe("ko-KR");
    expect(translateStored("panel.retry")).toBe("다시 시도");
  });

  it("저장한 언어를 받지 못하면 다른 언어로 연다", async () => {
    vi.doMock("./messages/ko-KR", offline);
    const { loadBootLocale, translateStored } = await boot("ko-KR");
    expect(await loadBootLocale()).toBe("en-US");
    expect(translateStored("panel.retry")).toBe("Retry");
  });

  it("하나도 받지 못하면 실패를 알린다", async () => {
    vi.doMock("./messages/ko-KR", offline);
    vi.doMock("./messages/en-US", offline);
    const { loadBootLocale } = await boot("en-US");
    await expect(loadBootLocale()).rejects.toThrow();
    const { showBootFailure } = await import("./bootFailure");
    const root = document.createElement("div");
    showBootFailure(root);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      "Couldn't load",
    );
    expect(root.querySelector("button")).toBeTruthy();
  });
});

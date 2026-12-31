/**
 * ADR-201 Phase 3 — shared `FileUpload` DOM consumer 단위 (jsdom).
 *
 * dryRun 진행률은 fake 모듈을 `loadEngine` 으로 주입해 본다. 서버 설정 변경은 실제 엔진으로 본다.
 * 확인하는 것:
 *   1) idle: host 가 넘긴 canonical 자식 (입력 표면 + 샘플 행) 을 그대로 그린다
 *   2) 파일 유입 → 엔진 lazy 로드 → 샘플 행이 런타임 행 (GridList + ProgressBar) 으로 바뀐다
 *      · 파일명은 텍스트 노드 (React escape) · 오류 코드는 `data-code`
 *   3) 엔진 로드 실패 → `E_ENGINE_UNAVAILABLE` + 정적 UI 유지 (console error 0)
 *   4) dryRun=false + vault placeholder 헤더 → `E_UNAUTHORIZED`, 엔진을 부르지 않는다 (m4)
 *   5) 문서 write 0 — 컴포넌트는 updateElementProps 같은 문서 채널을 받지도 않는다
 *   6) active 분기 (런타임 행 · endpoint 해석 · CSRF 헤더) 는 `FileUploadActive` lazy 모듈 —
 *      initial 에는 idle 껍데기만 (ADR-201 후속 번들 축소). 정적 import 0 을 소스로 확인한다.
 */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CollectionDataContext,
  type CollectionDataServices,
} from "@composition/shared";
import { FileUpload } from "@composition/shared/components/FileUpload";
import { csrfHeadersFromCookie } from "@composition/shared/components/FileUploadActive";
import type { UploadReactModule } from "@composition/shared";
import { useFileUploadIntake } from "@composition/shared";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Item = ReturnType<UploadReactModule["useUploadQueue"]>["items"][number];

/** dryRun 시뮬레이션 — add 즉시 queued, 옵션에 따라 첫 항목은 절반 진행 · 두 번째는 오류. */
function makeFakeEngine(): UploadReactModule {
  const useUploadQueue: UploadReactModule["useUploadQueue"] = (options) => {
    const [items, setItems] = useState<Item[]>([]);
    const api = useMemo(() => {
      const add = (files: File[]) => {
        const created: Item[] = files.map((file, index) => ({
          id: `item-${index}-${file.name}`,
          fingerprint: `${file.name}-${file.size}`,
          name: file.name,
          size: file.size,
          type: file.type,
          offset: index === 0 ? Math.floor(file.size / 2) : 0,
          status: index === 1 ? "error" : "uploading",
          attempt: 1,
          // (the first is retrying a dropped connection — still uploading; the second failed)
          lastError:
            index === 1
              ? {
                  code: "E_PATCH_BLOCKED",
                  status: 405,
                  message: "blocked",
                  retryable: false,
                }
              : {
                  code: "E_NETWORK",
                  status: 0,
                  message: "offline",
                  retryable: true,
                },
        }));
        setItems((prev) => [...prev, ...created]);
        return created;
      };
      const noop = () => {};
      return {
        add,
        start: noop,
        pause: noop,
        resume: noop,
        cancel: noop,
        remove: noop,
        queue: {
          add,
          start: noop,
          pause: noop,
          resume: noop,
          cancel: noop,
          remove: noop,
          getItems: () => [],
          subscribe: () => noop,
          destroy: noop,
        },
      };
    }, []);
    useEffect(() => {
      // 옵션이 dryRun 으로 왔는지 기록 (preview 안전 계약)
      (globalThis as { __lastUploadOptions?: unknown }).__lastUploadOptions =
        options;
    }, [options]);
    return { items, ...api };
  };
  return {
    useUploadQueue,
    useUploadItem: () => undefined,
  };
}

/** canonical 자식 대역 — FileTrigger 자리에서 컨텍스트로 파일을 밀어 넣는다. */
function FakeTrigger({ files }: { files: File[] }) {
  const intake = useFileUploadIntake();
  return (
    <button
      type="button"
      className="react-aria-FileTrigger"
      onClick={() => intake?.addFiles(files)}
    >
      Select files
    </button>
  );
}

const services: CollectionDataServices = {
  apiEndpointService: {
    getApiEndpoints: () => [
      {
        id: "ep-vault",
        name: "Vault",
        baseUrl: "https://files.example.com",
        path: "/tus",
        headers: { Authorization: "{{secret.UPLOAD_TOKEN}}" },
      },
      {
        id: "ep-plain",
        name: "Plain",
        baseUrl: "https://files.example.com",
        path: "/tus",
      },
      {
        id: "ep-live",
        name: "Live",
        baseUrl: "https://files.example.com",
        path: "/tus",
        uploadDryRun: false,
      },
    ],
  },
};

const files = [
  new File([new Uint8Array(1024)], "hello.txt", { type: "text/plain" }),
  new File([new Uint8Array(2048)], "<img onerror=x>.png", {
    type: "image/png",
  }),
];

function renderFileUpload(
  props: Partial<React.ComponentProps<typeof FileUpload>> = {},
) {
  return render(
    <CollectionDataContext.Provider value={services}>
      <FileUpload
        endpoint="ep-plain"
        loadEngine={async () => makeFakeEngine()}
        inputSurface={<FakeTrigger files={files} />}
        sampleRows={
          <>
            <div className="sample-row">report.pdf</div>
            <div className="sample-row">photo.jpg</div>
          </>
        }
        {...props}
      />
    </CollectionDataContext.Provider>,
  );
}

describe("FileUpload — DOM consumer", () => {
  it("idle 상태는 입력 표면 + 샘플 행을 그대로 그린다 (Skia 와 같은 트리)", () => {
    const { container } = renderFileUpload();
    const root = container.querySelector(".react-aria-FileUpload");
    expect(root).not.toBeNull();
    expect(root?.getAttribute("data-upload-state")).toBe("idle");
    expect(container.querySelectorAll(".sample-row")).toHaveLength(2);
    expect(screen.getByText("Select files")).toBeTruthy();
    expect(container.querySelector(".react-aria-FileUpload-status")).toBeNull();
  });

  it("파일 유입 → 엔진 lazy 로드 → 런타임 행 (파일명 텍스트 · 진행률 · 오류 코드)", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = renderFileUpload();
    await act(async () => {
      screen.getByText("Select files").click();
    });
    await waitFor(() =>
      expect(
        container
          .querySelector(".react-aria-FileUpload")
          ?.getAttribute("data-upload-state"),
      ).toBe("active"),
    );
    // 샘플 행은 사라지고 런타임 행 2
    expect(container.querySelectorAll(".sample-row")).toHaveLength(0);
    await waitFor(() =>
      expect(
        container.querySelectorAll(".react-aria-FileUpload-item"),
      ).toHaveLength(2),
    );
    // 입력 표면은 유지
    expect(screen.getByText("Select files")).toBeTruthy();
    // 파일명은 텍스트 노드 — 태그로 해석되지 않는다 (React escape)
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("<img onerror=x>.png");
    // 진행률 50% 라벨 · 오류 코드
    expect(container.textContent).toContain("50%");
    // (S2 체크리스트 §4.1, 2026-11-23) each row = thumbnail slot + S2 ProgressBar; only the failed file
    //   shows the S2 InlineAlert (negative · border) with a sentence — a retried error does not, and no
    //   raw code is shown (it stays in `data-code`).
    for (const item of container.querySelectorAll(
      ".react-aria-FileUpload-item",
    ))
      expect(
        item.querySelector(
          ".react-aria-FileUpload-row .react-aria-ProgressBar",
        ),
      ).toBeTruthy();
    const alerts = container.querySelectorAll(".react-aria-FileUpload-error");
    expect(alerts).toHaveLength(1);
    const error = alerts[0]!;
    expect(error.getAttribute("data-code")).toBe("E_PATCH_BLOCKED");
    expect(error.classList.contains("react-aria-InlineAlert")).toBe(true);
    expect(error.getAttribute("data-variant")).toBe("negative");
    expect(error.getAttribute("data-fill-style")).toBe("border");
    expect(error.getAttribute("role")).toBe("alert");
    expect(error.textContent).toContain("Upload failed");
    expect(error.textContent).toContain(
      "The server does not allow resumable uploads.",
    );
    expect(container.textContent).not.toContain("E_PATCH_BLOCKED");
    expect(container.textContent).not.toContain("E_NETWORK");
    // preview 안전 — 옵션이 dryRun 으로 갔다
    expect(
      (globalThis as { __lastUploadOptions?: { dryRun?: boolean } })
        .__lastUploadOptions?.dryRun,
    ).toBe(true);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("엔진 로드 실패 → E_ENGINE_UNAVAILABLE + 정적 UI 유지, console error 0", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = renderFileUpload({ loadEngine: async () => null });
    await act(async () => {
      screen.getByText("Select files").click();
    });
    await waitFor(() =>
      expect(
        container
          .querySelector(".react-aria-FileUpload-status")
          ?.getAttribute("data-code"),
      ).toBe("E_ENGINE_UNAVAILABLE"),
    );
    // (the uploader's own state — the same S2 InlineAlert, a sentence instead of the code)
    expect(
      container.querySelector(".react-aria-FileUpload-status")?.textContent,
    ).toBe("Uploads unavailableThe uploader could not load.");
    expect(container.querySelectorAll(".sample-row")).toHaveLength(2);
    expect(
      container
        .querySelector(".react-aria-FileUpload")
        ?.getAttribute("data-upload-state"),
    ).toBe("idle");
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("dryRun 미지정 → endpoint 정의의 uploadDryRun 을 따른다 (Phase 4 토글: false 면 실전송 옵션 + CSRF 쿠키 헤더)", async () => {
    document.cookie = "XSRF-TOKEN=abc%3D123; path=/";
    const { container } = renderFileUpload({ endpoint: "ep-live" });
    await act(async () => {
      screen.getByText("Select files").click();
    });
    await waitFor(() =>
      expect(
        container
          .querySelector(".react-aria-FileUpload")
          ?.getAttribute("data-upload-state"),
      ).toBe("active"),
    );
    const opts = (
      globalThis as {
        __lastUploadOptions?: {
          dryRun?: boolean;
          endpoint?: string;
          getHeaders?: () => Record<string, string>;
        };
      }
    ).__lastUploadOptions;
    expect(opts?.dryRun).toBe(false);
    expect(opts?.endpoint).toBe("https://files.example.com/tus");
    expect(opts?.getHeaders?.()).toEqual({ "X-CSRF-TOKEN": "abc=123" });
    document.cookie =
      "XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    expect(csrfHeadersFromCookie()).toEqual({});
  });

  it("dryRun=false + vault placeholder 헤더 → E_UNAUTHORIZED, 엔진을 부르지 않는다 (m4)", async () => {
    const loadEngine = vi.fn(async () => makeFakeEngine());
    const { container } = renderFileUpload({
      endpoint: "ep-vault",
      dryRun: false,
      loadEngine,
    });
    await act(async () => {
      screen.getByText("Select files").click();
    });
    await waitFor(() =>
      expect(
        container
          .querySelector(".react-aria-FileUpload-status")
          ?.getAttribute("data-code"),
      ).toBe("E_UNAUTHORIZED"),
    );
    expect(loadEngine).not.toHaveBeenCalled();
    expect(container.querySelectorAll(".sample-row")).toHaveLength(2);
  });

  it("활성 큐는 같은 URL에서도 변경된 쿠키 정책과 API 서버 범위를 따른다", async () => {
    const sent: [string, RequestCredentials | undefined][] = [];
    vi.stubGlobal("fetch", async (_url: URL, init: RequestInit) => {
      const method = init.method!;
      sent.push([method, init.credentials]);
      return new Response(null, {
        status: method === "POST" ? 201 : 204,
        headers: {
          "Tus-Resumable": "1.0.0",
          Location: "/tmp/1",
          "Upload-Offset": "3",
        },
      });
    });
    const view = (credentials: "same-origin" | "include", narrow = false) => (
      <CollectionDataContext.Provider
        value={{
          apiEndpointService: {
            getApiEndpoints: () => [
              {
                id: "files",
                name: "Files",
                baseUrl: narrow
                  ? "https://files.test/api"
                  : "https://files.test",
                path: narrow ? "/tus" : "/api/tus",
                credentials,
                uploadDryRun: false,
              },
            ],
          },
        }}
      >
        <FileUpload
          endpoint="files"
          chunkSize={1024}
          parallelUploads={1}
          retryDelays={[0]}
          inputSurface={<FakeTrigger files={[new File(["abc"], "a.txt")]} />}
        />
      </CollectionDataContext.Provider>
    );
    const { container, rerender } = render(view("include"));
    const send = async (status: string) => {
      sent.length = 0;
      await act(async () => screen.getByText("Select files").click());
      await waitFor(() => {
        expect(sent.some(([method]) => method === "POST")).toBe(true);
        expect(
          container.querySelector(`[data-status="${status}"]`),
        ).toBeTruthy();
      });
    };
    await send("done");
    expect(sent).toContainEqual(["PATCH", "include"]);
    rerender(view("include"));
    expect(container.querySelector('[data-status="done"]')).toBeTruthy();
    rerender(view("same-origin"));
    await send("done");
    expect(sent).toContainEqual(["POST", "same-origin"]);
    expect(sent).toContainEqual(["PATCH", "same-origin"]);
    rerender(view("same-origin", true));
    await send("error");
    expect(sent).toContainEqual(["POST", "same-origin"]);
    expect(sent.some(([method]) => method === "PATCH")).toBe(false);
  });

  it("dryRun=false + endpoint 미지정 → E_NO_ENDPOINT", async () => {
    const { container } = renderFileUpload({
      endpoint: undefined,
      dryRun: false,
    });
    await act(async () => {
      screen.getByText("Select files").click();
    });
    await waitFor(() =>
      expect(
        container
          .querySelector(".react-aria-FileUpload-status")
          ?.getAttribute("data-code"),
      ).toBe("E_NO_ENDPOINT"),
    );
  });

  it("isDisabled 면 유입을 받지 않는다", async () => {
    const loadEngine = vi.fn(async () => makeFakeEngine());
    const { container } = renderFileUpload({ isDisabled: true, loadEngine });
    await act(async () => {
      screen.getByText("Select files").click();
    });
    expect(loadEngine).not.toHaveBeenCalled();
    expect(
      container
        .querySelector(".react-aria-FileUpload")
        ?.getAttribute("data-disabled"),
    ).toBe("true");
  });

  it("FileUpload 껍데기는 FileUploadActive · resolveUploadEndpoint · 엔진을 정적으로 import 하지 않는다 (lazy 경계)", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    // vitest cwd = apps/builder
    const src = ["FileUpload.runtime.ts", "FileUpload.tsx"]
      .map((path) =>
        readFileSync(
          resolve(process.cwd(), "../../packages/shared/src/components", path),
          "utf8",
        ),
      )
      .join("\n");
    const staticImports = [
      ...src.matchAll(/^import\s[^;]*?from\s+"([^"]+)"/gms),
    ].map((m) => m[1]);
    expect(staticImports).not.toContain("./FileUploadActive");
    expect(staticImports.some((s) => s.includes("resolveUploadEndpoint"))).toBe(
      false,
    );
    expect(staticImports.some((s) => s.includes("@composition/upload"))).toBe(
      false,
    );
    expect(src).toMatch(/import\("\.\/FileUploadActive"\)/);
  });
});

// S2 체크리스트 §4.1 (2026-11-23): the catalog DOM's DropZone goes through the FileUpload intake (as the
//   FileTrigger did) — inside a disabled FileUpload it is disabled, and a drop goes to the queue.
describe("catalog DOM DropZone = DropZoneIntake", () => {
  afterEach(cleanup);
  it("is disabled by its FileUpload and plain outside one", async () => {
    const { INTERNAL_RENDERERS } =
      await import("../../../../../../packages/shared/src/catalog/runtime/domRegistry.runtime");
    const { FileUploadStateContext } = await import("@composition/shared");
    const Zone = INTERNAL_RENDERERS.dropzone as unknown as (
      props: Record<string, unknown>,
    ) => ReactElement;
    const inside = render(
      <FileUploadStateContext.Provider
        value={{ addFiles: () => {}, isDisabled: true }}
      >
        <Zone>zone</Zone>
      </FileUploadStateContext.Provider>,
    );
    expect(
      inside.container
        .querySelector(".react-aria-DropZone")
        ?.hasAttribute("data-disabled"),
    ).toBe(true);
    cleanup();
    const outside = render(<Zone>zone</Zone>);
    expect(
      outside.container
        .querySelector(".react-aria-DropZone")
        ?.hasAttribute("data-disabled"),
    ).toBe(false);
  });
});

/**
 * ADR-356 §6.3 — the upload's transport: every request of the engine goes through here, and only
 * inside the endpoint's API server. `fetch` with `redirect: "manual"` — XHR follows a redirect by
 * itself, with the bytes. The addresses the server gives (`Location`) and the ones kept to resume
 * are checked as the endpoint's own is.
 */
import type {
  HttpDriver,
  HttpRequest,
  HttpResponse,
  UploadError,
} from "@composition/upload";
import {
  apiFetchPolicy,
  inApiScope,
  type ApiScope,
} from "../collections/apiServerAddress";

const failure = (
  code: string,
  message: string,
  retryable = false,
): UploadError => ({ code, message, retryable });

/** An address the engine kept that is not this server's: as one the server no longer has. */
const GONE: HttpResponse = { status: 404, header: () => null };

export function createApiServerUploadDriver(scope: ApiScope): HttpDriver {
  return {
    async send(request: HttpRequest): Promise<HttpResponse> {
      let url: URL | undefined;
      try {
        url = new URL(request.url);
      } catch {
        // (Not an address: outside.)
      }
      if (!url || !inApiScope(url, scope)) {
        // (A resume asks first — the record is dropped and the upload made anew.)
        if (request.method === "HEAD") return GONE;
        throw failure(
          "E_OUTSIDE_SERVER",
          "업로드 서버가 준 주소가 API 서버 밖입니다",
        );
      }
      let response: Response;
      try {
        response = await fetch(url, {
          method: request.method,
          headers: request.headers,
          body: request.body ?? undefined,
          ...apiFetchPolicy(
            request.withCredentials ? "include" : "same-origin",
          ),
          signal: request.signal,
        });
      } catch (error) {
        const aborted = (error as Error)?.name === "AbortError";
        throw failure(
          aborted ? "E_ABORTED" : "E_NETWORK",
          (error as Error)?.message ?? "network error",
          !aborted,
        );
      }
      if (response.type === "opaqueredirect")
        throw failure(
          "E_REDIRECTED",
          "API 서버가 업로드를 다른 주소로 넘겼습니다",
        );
      const text =
        request.method === "HEAD"
          ? undefined
          : await response.text().catch(() => undefined);
      return {
        status: response.status,
        header: (name) => response.headers.get(name),
        text,
      };
    },
  };
}

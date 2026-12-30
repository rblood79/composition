/** ADR-356 test support: the store's API server of an address, and an endpoint's fields naming it. */
import type { ApiServer } from "../../../../../types/builder/data.types";

export const testApiServer = (
  baseUrl: string,
  patch: Partial<ApiServer> = {},
): ApiServer => {
  const key =
    baseUrl
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "app";
  return {
    id: key,
    key,
    name: key,
    baseUrl,
    credentials: "same-origin",
    ...patch,
  };
};

export const onServer = (baseUrl: string, patch: Partial<ApiServer> = {}) => {
  const server = testApiServer(baseUrl, patch);
  return { serverId: server.id, server };
};

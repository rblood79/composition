// @vitest-environment node
/** A folder holding another tool's `manifest.json` is asked about, never overwritten. */
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";

const FOREIGN = '{"name":"my web app","icons":[]}';
const files = new Map<string, Uint8Array>();

/** Own data only — the handle is structured-cloned into the link record. */
class FakeDirectory {
  readonly name = "site";
  async getFileHandle(name: string, options?: { create?: boolean }) {
    if (!files.has(name) && !options?.create) throw new Error("NotFoundError");
    return {
      getFile: async () => ({
        arrayBuffer: async () => files.get(name)!.slice().buffer,
        lastModified: 1,
      }),
      createWritable: async () => ({
        write: async (bytes: Uint8Array) => void files.set(name, bytes),
        close: async () => {},
      }),
    };
  }
  async getDirectoryHandle() {
    return this;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe("connectProjectDirectory", () => {
  it("a manifest.json this format did not write is a conflict", async () => {
    vi.stubGlobal("window", {
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    });
    files.set("manifest.json", new TextEncoder().encode(FOREIGN));
    const { connectProjectDirectory } = await import("../projectDirectoryLink");
    const state = await connectProjectDirectory(
      "p",
      new FakeDirectory() as unknown as FileSystemDirectoryHandle,
      {
        collectContent: () => ({
          project: { id: "p", name: "P" },
          document: { children: [] },
        }),
      } as never,
    );
    expect(state.status).toBe("conflict");
    expect(new TextDecoder().decode(files.get("manifest.json"))).toBe(FOREIGN);
  });
});

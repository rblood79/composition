// @vitest-environment node
/**
 * ADR-346 리뷰 h2 — 「폴더 내용으로 열기」 가 거절돼도 다음 저장이 폴더 세대를 덮던 결함.
 * 읽기는 연결 기록을 바꾸지 않고, 문서 적용이 성공한 뒤에만 폴더 세대를 확정한다.
 */
import "fake-indexeddb/auto";
import { createHash } from "node:crypto";
import {
  buildV2Generation,
  memoryV2Directory,
  readManifestRevision,
  writeV2Directory,
  type ProjectContentV2,
} from "@composition/shared/assets";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** 폴더 하나 — 파일은 모듈 밖 Map 에 있고 (연결 기록으로 복제되는 handle 은 자기 데이터만 든다) */
const files = new Map<string, Uint8Array>();

class FakeDirectory {
  readonly kind = "directory";
  constructor(
    readonly name: string,
    readonly prefix: string,
  ) {}
  async getFileHandle(name: string, options?: { create?: boolean }) {
    const key = `${this.prefix}${name}`;
    if (!files.has(key) && !options?.create) throw new Error("NotFoundError");
    return {
      kind: "file",
      getFile: async () => ({
        arrayBuffer: async () => files.get(key)!.slice().buffer,
        lastModified: 1,
      }),
      createWritable: async () => ({
        write: async (bytes: Uint8Array) => void files.set(key, bytes),
        close: async () => {},
      }),
    };
  }
  async getDirectoryHandle(name: string) {
    return new FakeDirectory(name, `${this.prefix}${name}/`);
  }
  async removeEntry(name: string) {
    files.delete(`${this.prefix}${name}`);
  }
  async *entries() {
    for (const key of files.keys()) {
      if (!key.startsWith(this.prefix)) continue;
      const rest = key.slice(this.prefix.length);
      if (!rest.includes("/")) yield [rest, { kind: "file" }] as const;
    }
  }
}

const content: ProjectContentV2 = {
  project: { id: "p", name: "P" },
  document: { children: [] },
};

async function seedGeneration(revision: number): Promise<void> {
  const generation = await buildV2Generation(content, async () => null, {
    revision,
    previousRevision: revision > 1 ? revision - 1 : null,
  });
  await writeV2Directory(memoryV2Directory(files), generation, {
    keepPrevious: 1,
  });
}

/** 파일 경로 · 크기 · 해시 — 실패 메시지가 바이트 덤프가 되지 않게 */
function snapshot(): string[] {
  return [...files.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(
      ([path, bytes]) =>
        `${path} ${bytes.length} ${createHash("sha1").update(bytes).digest("hex")}`,
    );
}

beforeEach(() => {
  files.clear();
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
  vi.stubGlobal(
    "CustomEvent",
    class extends Event {
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        super(type);
        this.detail = init?.detail;
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

async function connectConflicted(projectId: string) {
  await seedGeneration(5);
  const mod = await import("../projectDirectoryLink");
  const state = await mod.connectProjectDirectory(
    projectId,
    new FakeDirectory("site", "") as unknown as FileSystemDirectoryHandle,
    { collectContent: () => content },
  );
  expect(state.status).toBe("conflict");
  return mod;
}

describe("폴더 내용으로 열기 — 적용이 거절되면 폴더 세대를 확정하지 않는다", () => {
  it("적용이 throw 하면 충돌 상태가 남고 이후 저장이 폴더를 바꾸지 않는다", async () => {
    const mod = await connectConflicted("p-open-reject");
    const before = snapshot();

    await expect(
      mod.runDirectoryLinkAction("p-open-reject", "open", async () => {
        throw new Error("UNSUPPORTED_PROJECT_FORMAT");
      }),
    ).rejects.toThrow("UNSUPPORTED_PROJECT_FORMAT");

    const link = mod.getDirectoryLink("p-open-reject")!;
    expect(link.state.status).toBe("conflict");
    // 일반 저장 두 번 (자동 저장과 같은 경로)
    await link.write();
    await link.write();
    expect(link.state.status).toBe("conflict");
    expect(snapshot()).toEqual(before);
    expect(await readManifestRevision(memoryV2Directory(files))).toBe(5);
  });

  it("적용이 성공하면 폴더 세대를 확정하고 다음 저장이 그 위에 쓴다 (대조군)", async () => {
    const mod = await connectConflicted("p-open-ok");

    await mod.runDirectoryLinkAction("p-open-ok", "open", async () => {});

    const link = mod.getDirectoryLink("p-open-ok")!;
    expect(link.state).toMatchObject({ status: "synced", lastRevision: 5 });
    await link.write();
    expect(await readManifestRevision(memoryV2Directory(files))).toBe(6);
  });

  it("적용이 진행 중일 때 「덮어쓰기」 를 눌러도 폴더를 바꾸지 않는다", async () => {
    const mod = await connectConflicted("p-open-busy");
    const before = snapshot();
    let during: string[] = [];

    await mod.runDirectoryLinkAction("p-open-busy", "open", async () => {
      const link = mod.getDirectoryLink("p-open-busy")!;
      await link.write(true); // 충돌 검사를 건너뛰는 사용자 선택
      during = snapshot();
    });

    expect(during).toEqual(before);
  });

  it("적용 중 문서가 다시 열려 연결이 복원돼도 새 연결 객체가 세대를 확정한다", async () => {
    // 적용은 `reopen` 으로 workspace 를 바꾸고, 그러면 연결 복원 effect 가 새 연결 객체를 만든다 —
    // 확정이 옛 객체에만 가면 다음 저장이 다시 충돌한다.
    const mod = await connectConflicted("p-open-resume");

    await mod.runDirectoryLinkAction("p-open-resume", "open", async () => {
      await mod.resumeProjectDirectoryLink("p-open-resume", {
        collectContent: () => content,
      });
    });

    const link = mod.getDirectoryLink("p-open-resume")!;
    // 복원된 객체의 handle 은 IndexedDB 복제본이라 이 대역으로는 쓸 수 없다 — 상태 확정만 본다.
    expect(link.state).toMatchObject({ status: "synced", lastRevision: 5 });
  });
});

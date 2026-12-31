/** ADR-356 §8 · R21 · G4 — a bundle written over an earlier one never takes a file that is the customer's. */
import { beforeEach, describe, expect, it } from "vitest";
import { buildBundle } from "../buildBundle";
import {
  BundleConflictError,
  type BundleFolderTarget,
  BundleWriteError,
  writeBundleFolder,
} from "../bundleFolder";
import { encodeJson, parseBundleRecord } from "../bundleRecord";
import { contentOf, runtimeOf, server } from "./deliveryFixture";

const text = (value: string) => new TextEncoder().encode(value);
const bundleOf = (
  runtime: Record<string, string>,
  content = contentOf({ s: server() }),
) =>
  buildBundle({
    content,
    readAsset: async () => null,
    runtime: runtimeOf(runtime),
    checks: { blocked: [], notices: [] },
  });

class Folder implements BundleFolderTarget {
  files = new Map<string, Uint8Array>();
  log: string[] = [];
  fail: (action: string) => boolean = () => false;
  private step(action: string) {
    if (this.fail(action)) throw new Error(`failed: ${action}`);
    this.log.push(action);
  }
  async read(path: string) {
    if (this.fail(`read ${path}`)) throw new Error("unreadable");
    return this.files.get(path) ?? null;
  }
  async write(path: string, bytes: Uint8Array) {
    // (as the browser's: the file is made, empty, before its content is written)
    if (!this.files.has(path)) this.files.set(path, new Uint8Array());
    this.step(`write ${path}`);
    this.files.set(path, bytes);
  }
  async remove(path: string) {
    this.step(`remove ${path}`);
    this.files.delete(path);
  }
  snapshot = () => new Map(this.files);
  record = () => parseBundleRecord(this.files.get("bundle.json")!)!;
}

const v1 = { "assets/old-1.js": "old", "assets/app-1.js": "app one" };
const v2 = { "assets/new-2.js": "new" };
const config = (apiServers: unknown) =>
  encodeJson({ formatVersion: 1, apiServers });
let folder: Folder;

/** The folder is exactly the bundle, `config.json` aside. */
function expectWhole(bundle: Awaited<ReturnType<typeof bundleOf>>) {
  const { "config.json": _config, ...files } = Object.fromEntries(folder.files);
  expect(files).toEqual({
    ...Object.fromEntries(bundle.files),
    "bundle.json": encodeJson(bundle.record),
  });
  expect(folder.record().pending).toBeUndefined();
}

beforeEach(() => {
  folder = new Folder();
});

describe("새 폴더", () => {
  it("묶음과 같다 — 기록을 가장 먼저, 진입 문서를 마지막에 쓴다", async () => {
    const bundle = await bundleOf(v1);
    folder.files.set("notes.txt", text("mine"));
    await writeBundleFolder(folder, bundle);
    expect(folder.files.get("notes.txt")).toEqual(text("mine"));
    folder.files.delete("notes.txt");
    expectWhole(bundle);
    expect(folder.files.get("config.json")).toEqual(bundle.config);
    expect(folder.log[0]).toBe("write bundle.json");
    expect(folder.log.at(-1)).toBe("write index.html");
  });

  it("어느 쓰기에서 멈춰 빈 파일이 남아도 다음 내보내기가 끝낸다 — config.json 도 채운다", async () => {
    const bundle = await bundleOf(v1);
    await writeBundleFolder(folder, bundle);
    const writes = folder.log.length;
    for (let stop = 0; stop < writes; stop += 1) {
      folder = new Folder();
      let count = 0;
      folder.fail = (action) => !action.startsWith("read ") && count++ === stop;
      await expect(writeBundleFolder(folder, bundle)).rejects.toBeInstanceOf(
        BundleWriteError,
      );
      folder.fail = () => false;
      await writeBundleFolder(folder, bundle);
      expectWhole(bundle);
      expect(folder.files.get("config.json")).toEqual(bundle.config);
    }
  });

  it("묶음이 쓸 자리에 다른 파일이 있으면 아무것도 쓰지 않는다", async () => {
    folder.files.set("index.html", text("their site"));
    const before = folder.snapshot();
    const failure = writeBundleFolder(folder, await bundleOf(v1));
    await expect(failure).rejects.toMatchObject({
      reason: "files",
      paths: ["index.html"],
    });
    expect(folder.files).toEqual(before);
    expect(folder.log).toEqual([]);
  });

  it("기존 기록이 없는 폴더의 빈 설정도 덮어쓰지 않는다", async () => {
    folder.files.set("config.json", text(""));
    await expect(
      writeBundleFolder(folder, await bundleOf(v1)),
    ).rejects.toMatchObject({
      reason: "config",
      paths: ["config.json"],
    });
    expect(folder.log).toEqual([]);
  });

  it("설정을 처음 만들다 중단된 경우만 빈 파일을 채우고 생성 표시를 지운다", async () => {
    folder.fail = (action) => action === "write config.json";
    await expect(
      writeBundleFolder(folder, await bundleOf(v1)),
    ).rejects.toBeInstanceOf(BundleWriteError);
    expect(folder.files.get("config.json")).toEqual(text(""));
    expect(folder.record()).toMatchObject({ pendingConfig: true });
    folder.fail = (action) => action === "write index.html";
    const next = await bundleOf(v2);
    await expect(writeBundleFolder(folder, next)).rejects.toBeInstanceOf(
      BundleWriteError,
    );
    expect(folder.files.get("config.json")).toEqual(next.config);
    expect(folder.record()).not.toHaveProperty("pendingConfig");
    folder.files.set("config.json", text(""));
    folder.fail = () => false;
    await expect(writeBundleFolder(folder, next)).rejects.toMatchObject({
      reason: "config",
    });
  });

  it("설정 생성이 중단된 뒤 고객이 채운 설정은 재시도 때 보존한다", async () => {
    folder.fail = (action) => action === "write config.json";
    await expect(
      writeBundleFolder(folder, await bundleOf(v1)),
    ).rejects.toBeInstanceOf(BundleWriteError);
    const customer = config({ main: { baseUrl: "/erp" } });
    folder.files.set("config.json", customer);
    folder.fail = () => false;
    const next = await bundleOf(v2);
    await expect(writeBundleFolder(folder, next)).resolves.toMatchObject({
      configKept: true,
      configMissing: [],
    });
    expect(folder.files.get("config.json")).toEqual(customer);
    expectWhole(next);
  });

  it("판정과 최초 쓰기 사이에 고객이 추가한 설정은 덮어쓰지 않는다", async () => {
    const customer = config({ main: { baseUrl: "/erp" } });
    const write = folder.write.bind(folder);
    folder.write = async (path, bytes) => {
      await write(path, bytes);
      if (path === "bundle.json") folder.files.set("config.json", customer);
    };
    await expect(
      writeBundleFolder(folder, await bundleOf(v1)),
    ).rejects.toMatchObject({ path: "config.json" });
    expect(folder.files.get("config.json")).toEqual(customer);
  });
});

describe("다시 쓰기", () => {
  beforeEach(async () => {
    await writeBundleFolder(folder, await bundleOf(v1));
    folder.log = [];
  });

  it("없어진 파일을 지우고, 고객의 config.json 과 따로 둔 파일은 그대로 둔다", async () => {
    const customer = config({ other: { baseUrl: "/erp" } });
    folder.files.set("config.json", customer);
    folder.files.set("assets/theirs.js", text("x"));
    const next = await bundleOf(v2);
    const result = await writeBundleFolder(folder, next);
    expect(result).toMatchObject({
      configKept: true,
      configMissing: ["main"],
      removed: 1,
    });
    expect(folder.files.get("config.json")).toEqual(customer);
    expect(folder.files.get("assets/theirs.js")).toEqual(text("x"));
    folder.files.delete("assets/theirs.js");
    expectWhole(next);
  });

  it.each([
    ["빈 파일", text("")],
    ["손상된 JSON", text("{")],
    ["버전 없음", encodeJson({ apiServers: { main: { baseUrl: "/" } } })],
    ["주소 오류", config({ main: { baseUrl: "prod.example/api" } })],
    [
      "쿠키 설정 오류",
      config({ main: { baseUrl: "/erp", credentials: "omit" } }),
    ],
  ])("열 수 없는 고객 설정이면 쓰기 전에 멈춘다 — %s", async (_name, bytes) => {
    folder.files.set("config.json", bytes);
    const before = folder.snapshot();
    await expect(
      writeBundleFolder(folder, await bundleOf(v2)),
    ).rejects.toMatchObject({
      reason: "config",
      paths: ["config.json"],
    });
    expect(folder.log).toEqual([]);
    expect(folder.files).toEqual(before);
  });

  it("같은 묶음이면 기록만 다시 쓴다", async () => {
    await writeBundleFolder(folder, await bundleOf(v1));
    expect(folder.log).toEqual(["write bundle.json"]);
  });

  it.each([
    ["바꿀 파일", "assets/app-1.js"],
    ["지울 파일", "assets/old-1.js"],
  ])("고객이 고친 파일이 있으면 멈춘다 — %s", async (_name, path) => {
    folder.files.set(path, text("edited"));
    const before = folder.snapshot();
    await expect(
      writeBundleFolder(folder, await bundleOf(v2)),
    ).rejects.toMatchObject({ reason: "files", paths: [path] });
    expect(folder.files).toEqual(before);
  });

  it("다른 프로젝트의 묶음 · 읽을 수 없는 기록이면 멈춘다", async () => {
    const other = await bundleOf(v2);
    other.record.project.id = "project:other";
    const before = folder.snapshot();
    await expect(writeBundleFolder(folder, other)).rejects.toMatchObject({
      reason: "project",
    });
    folder.files.set("bundle.json", text("{}"));
    await expect(
      writeBundleFolder(folder, await bundleOf(v2)),
    ).rejects.toMatchObject({ reason: "record" });
    folder.files.set("bundle.json", before.get("bundle.json")!);
    expect(folder.files).toEqual(before);
  });

  it("읽지 못한 파일은 없는 것으로 보지 않는다", async () => {
    folder.fail = (action) => action === "read assets/app-1.js";
    await expect(
      writeBundleFolder(folder, await bundleOf(v2)),
    ).rejects.toBeInstanceOf(BundleConflictError);
    expect(folder.log).toEqual([]);
  });

  it("지우기가 실패하면 실패다 — 문서를 바꿔 다시 내보내면 남김없이 치운다", async () => {
    folder.fail = (action) => action === "remove assets/old-1.js";
    await expect(
      writeBundleFolder(folder, await bundleOf(v2)),
    ).rejects.toBeInstanceOf(BundleWriteError);
    expect(folder.record().pending?.map(({ path }) => path)).toContain(
      "assets/old-1.js",
    );
    folder.fail = () => false;
    const third = await bundleOf(
      { "assets/third-3.js": "3" },
      contentOf({ s: server({ name: "Renamed" }) }),
    );
    await writeBundleFolder(folder, third);
    expectWhole(third);
  });

  it("어느 쓰기에서 멈춰도 다음 내보내기가 끝낸다", async () => {
    const start = folder.snapshot();
    const second = await bundleOf(v2);
    const third = await bundleOf({ "assets/third-3.js": "3" });
    await writeBundleFolder(folder, second);
    const actions = [...folder.log];
    expect(actions.length).toBeGreaterThan(4);
    for (let stop = 0; stop < actions.length; stop += 1) {
      folder.files = new Map(start);
      let count = 0;
      folder.fail = (action) => !action.startsWith("read ") && count++ === stop;
      await expect(writeBundleFolder(folder, second)).rejects.toBeInstanceOf(
        BundleWriteError,
      );
      folder.fail = () => false;
      await writeBundleFolder(folder, third);
      expectWhole(third);
    }
  });

  it("판정한 뒤에 고객이 바꾼 파일은 건드리지 않는다", async () => {
    const write = folder.write.bind(folder);
    folder.write = async (path, bytes) => {
      await write(path, bytes);
      if (path === "bundle.json")
        folder.files.set("assets/old-1.js", text("just edited"));
    };
    await expect(
      writeBundleFolder(folder, await bundleOf(v2)),
    ).rejects.toBeInstanceOf(BundleWriteError);
    expect(folder.files.get("assets/old-1.js")).toEqual(text("just edited"));
  });
});

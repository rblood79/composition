/**
 * 아이콘 path 데이터의 등록부 — `getIconData` 는 여기 설치된 것만 본다.
 *
 * 전체 데이터 (`lucideIconData.generated.ts` — 2,020 개 · gzip 98 kB) 를 이 파일이 import 하지 않는
 * 것이 요점이다. 누가 무엇을 설치하나:
 *
 * - Builder · Preview · 테스트: `./lucideIcons` 를 import 하면 전체가 설치된다 (Canvas 는 동기 조회).
 * - Publish: 기본 묶음 (`./lucideCoreIconData.generated`) 과 프로젝트 파일이 싣고 온 아이콘만
 *   설치하고 (`installIconData`), 둘 다에 없는 이름을 만나면 전체를 그때 불러온다
 *   (`setIconDataLoader`). 방문자 첫 로드에서 전체가 빠진다.
 *
 * 데이터 형태는 Lucide 원본 그대로다: viewBox 0 0 24 24 · strokeWidth 2 · round cap/join. Canvas 는
 * `Path.MakeFromSVGString()` 으로, DOM 은 `<path d>` 로 같은 데이터를 그린다.
 */
import { spectrumIconData } from "./spectrumIcons";

/** Lucide 아이콘 데이터: SVG path `d` 속성 배열 (24x24 viewBox 기준) */
export interface LucideIconData {
  /** 생략하면 Lucide의 24px viewBox와 stroke를 사용한다. */
  viewBoxSize?: number;
  filled?: boolean;
  /** SVG path d 속성 배열 (다중 경로 지원) */
  paths: string[];
  /** circle 요소 (cx, cy, r) — search 등 아이콘용 */
  circles?: Array<{ cx: number; cy: number; r: number }>;
}

export type IconDataTable = Readonly<Record<string, LucideIconData>>;

/** 전체 데이터 한 벌 — path 표와 alias (다른 이름 → 원래 이름). */
export interface IconDataSet {
  readonly data: IconDataTable;
  readonly aliases: Readonly<Record<string, string>>;
}

/** Lucide · S2 글리프 이름의 꼴. 이 꼴이 아닌 값 (`{icon}` · 빈 값) 은 조회해 볼 것도 없이 없다. */
const ICON_NAME = /^[a-z][a-z0-9-]*$/;

/** 추가로 설치한 것 (기본 묶음 · 프로젝트 파일) — 전체보다 먼저 읽는다. */
const added = new Map<string, LucideIconData>();
/** 전체. 있으면 없는 이름은 정말 없는 이름이다. */
let all: IconDataSet | null = null;
let loader: (() => Promise<IconDataSet>) | null = null;
let loading: Promise<void> | null = null;
let loadFailed = false;
let version = 0;
let warned = false;
const listeners = new Set<() => void>();
/** 전체를 기다리며 「있을 수 있다」 고 답해 준 이름 — 도착했을 때 없으면 그 답이 틀린 것이다. */
const awaited = new Set<string>();
const refutedListeners = new Set<() => void>();

function own<T>(
  table: Readonly<Record<string, T>>,
  key: string,
): T | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

function changed(): void {
  version += 1;
  for (const listener of [...listeners]) listener();
}

/** 기다림이 끝났다 (전체 도착 · 로드 실패) — 기다리게 한 이름 중 끝내 없는 것이 있으면 알린다. */
function settled(): void {
  const refuted = [...awaited].some((name) => !installedIconData(name));
  awaited.clear();
  changed();
  if (refuted) for (const listener of [...refutedListeners]) listener();
}

/**
 * 설치된 Lucide 데이터 (alias 포함, S2 글리프 제외). 조회만 한다 — 없다고 전체를 부르지 않는다.
 * 프로젝트 파일에 실을 아이콘을 고르는 쪽이 쓴다.
 */
export function installedIconData(name: string): LucideIconData | null {
  const direct = added.get(name) ?? (all && own(all.data, name));
  if (direct) return direct;
  const canonical = all && own(all.aliases, name);
  return (canonical && own(all!.data, canonical)) || null;
}

/** 추가 설치 — 기본 묶음 · 프로젝트 파일이 싣고 온 아이콘. 같은 이름은 뒤에 설치한 것이 쓴다. */
export function installIconData(data: IconDataTable): void {
  const names = Object.keys(data);
  if (names.length === 0) return;
  for (const name of names) added.set(name, data[name]);
  // 전체 로드가 실패했던 문서도 새 설치 (다른 프로젝트를 연 것) 뒤에는 다시 불러 본다.
  if (loadFailed) {
    loadFailed = false;
    loading = null;
  }
  changed();
}

/** 전체 설치. 이 뒤로 없는 이름은 기다리지 않는다. */
export function installAllIconData(
  data: IconDataTable,
  aliases: Readonly<Record<string, string>>,
): void {
  all = { data, aliases };
  settled();
}

/** 전체를 나중에 불러오는 방법. 설치되지 않은 아이콘 이름을 처음 조회할 때 한 번 부른다. */
export function setIconDataLoader(
  load: (() => Promise<IconDataSet>) | null,
): void {
  loader = load;
}

/**
 * 지금은 데이터가 없지만 전체가 오면 있을 수 있는 이름인가. 그리는 쪽은 이 동안 자리를 비워 두고
 * (상자는 그대로), 도착하면 `subscribeIconData` 로 글리프를 채운다. 그렇다고 답한 이름은 기억한다 —
 * 끝내 없는 이름이면 `onIconDataRefuted` 로 알린다.
 */
export function iconDataPending(name: string): boolean {
  const pending =
    !all &&
    loader !== null &&
    !loadFailed &&
    ICON_NAME.test(name) &&
    !added.has(name) &&
    spectrumIconData(name, "M") === undefined;
  if (pending) awaited.add(name);
  return pending;
}

function requestAll(): void {
  if (loading || !loader) return;
  loading = loader().then(
    (set) => installAllIconData(set.data, set.aliases),
    (error: unknown) => {
      // 못 받았으면 없는 이름으로 그린다 (자리를 비운 채 두지 않는다).
      loadFailed = true;
      console.error("[icons] 전체 아이콘 데이터를 불러오지 못했다:", error);
      settled();
    },
  );
}

/** 설치가 바뀔 때마다 (추가 설치 · 전체 도착 · 전체 로드 실패). */
export function subscribeIconData(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 「있을 수 있다」 (`iconDataPending`) 고 답했던 이름이 끝내 없는 이름으로 드러났을 때 — 그 답으로
 * 자리를 잡아 둔 쪽 (세션의 표시 여부 판정) 이 다시 읽는다. 기다린 이름이 전부 있었으면 부르지
 * 않는다: 글리프는 `subscribeIconData` 구독자가 채우고 표시 여부는 그대로다.
 */
export function onIconDataRefuted(listener: () => void): () => void {
  refutedListeners.add(listener);
  return () => {
    refutedListeners.delete(listener);
  };
}

/** `subscribeIconData` 의 snapshot — 설치가 바뀌면 달라진다. */
export function iconDataVersion(): number {
  return version;
}

/**
 * 아이콘 경로 데이터 조회
 *
 * @param name - 아이콘 이름 (예: 'chevron-down')
 * @param family - 아이콘 라이브러리 (기본: 'lucide')
 * @returns 아이콘 데이터 또는 null (없는 이름이거나, 전체를 기다리는 중 — `iconDataPending`)
 */
export function getIconData(
  name: string,
  family: string = "lucide",
  size: string = "M",
): LucideIconData | null {
  if (family !== "lucide") return null;
  const spectrum = spectrumIconData(name, size);
  if (spectrum) return spectrum;
  const data = installedIconData(name);
  if (data) return data;
  if (all) return null;
  if (iconDataPending(name)) requestAll();
  else if (!loader && !warned && ICON_NAME.test(name)) {
    // 전체도 loader 도 없다 = 이 실행 문맥이 아이콘을 설치하지 않았다. Canvas · Preview 의 아이콘이
    // 조용히 사라지므로 알린다.
    warned = true;
    console.error(
      `[icons] 아이콘 데이터가 설치되지 않았다 ("${name}"). Builder 쪽 진입 · 테스트는 ` +
        "`@composition/rendering/icons/lucideIcons` 를 import 한다.",
    );
  }
  return null;
}

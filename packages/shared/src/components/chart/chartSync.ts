/**
 * ADR-352 Phase 3 — 같은 묶음 (`syncId`) 의 차트 · 표가 주고받는 것. Preview · Publish 의 실행 상태이고 저장하지 않는다.
 *
 * 묶음은 (문서 · 페이지 · 이름) 이다. 가리킨 범주의 글자는 묶음 전체가 받는다 (ADR-306 그대로 — 반복 카드의 작은 차트들이
 * 같은 날짜를 함께 가리킨다). 구간과 표의 행은 같은 반복 항목 (`item`) 안에서만 받는다.
 */
import type { ChartRange } from "@composition/rendering";

/** 이 차트 · 표가 놓인 자리와 읽는 원천 (session 이 준다 — `CatalogDomRuntime.syncScopeOf`). */
export interface ChartSyncScope {
  /** 문서 · 페이지. */
  page: string;
  /** 반복 항목의 안정 key ("" — 반복 밖). */
  item: string;
  /** 원천 collection · 그 행을 가리키는 key 열. 행 번호로만 가리킬 수 있는 원천 · 묶은 행이면 없다. */
  source?: string;
  keyField?: string;
}

/** 가리킨 것 — 범주 글자 (차트) · 원천의 행 key (차트 ↔ 표). */
export interface ChartSyncActive {
  label: string | null;
  /** 시간 축이면 그 시각 (epoch) — 글자가 다르게 적혔어도 같은 때를 맞춘다. */
  time?: number;
  /** `원천 \n key 열` 과 행 key. */
  rows?: { source: string; keys: readonly string[] };
}

export interface ChartSyncRange {
  range: ChartRange | null;
  /**
   * 구간이 뜻하는 축 — 같은 것끼리만 주고받는다 (되돌리기도). 시각은 어디서나 같은 뜻이라 `time` 하나이고, 숫자 · 범주는
   * 원천과 열이다.
   */
  field: string;
}

export type ChartSyncMessage =
  | { kind: "active"; value: ChartSyncActive | null }
  | { kind: "range"; value: ChartSyncRange };

type Listener = (
  message: ChartSyncMessage,
  meta: { item: string; seq: number },
) => void;

interface Group {
  members: Map<object, { fn: Listener; item: string }>;
  /** 지금 가리키는 쪽 — 이쪽만 자기 강조를 지운다. */
  active: { from: object; value: ChartSyncActive } | null;
  /** 반복 항목 · 축마다 마지막 구간 — 늦게 들어온 차트가 받는다. 보낸 쪽이 떠나면 지운다. */
  ranges: Map<string, { from: object; value: ChartSyncRange }>;
}
const rangeAt = (item: string, { field }: ChartSyncRange) =>
  `${item}\n${field}`;
const groups = new Map<string, Group>();
let seq = 0;

export const chartSyncKey = (
  scope: Pick<ChartSyncScope, "page"> | undefined,
  id: string,
): string => `${scope?.page ?? ""}\n${id}`;

function post(group: Group, from: object, message: ChartSyncMessage): void {
  const item = group.members.get(from)?.item ?? "";
  seq += 1;
  // (사본을 돈다 — 받는 쪽이 이 안에서 나가거나 들어와도 이번 전달은 그대로다.)
  for (const [member, { fn, item: own }] of [...group.members])
    if (member !== from && (message.kind === "active" || own === item))
      fn(message, { item, seq });
}

/** 묶음에 들어간다. 돌려주는 함수로 나간다 — 자기가 남긴 강조 · 구간을 거둔다. */
export function joinChartSync(
  key: string,
  self: object,
  item: string,
  fn: Listener,
): () => void {
  let group = groups.get(key);
  if (!group)
    groups.set(
      key,
      (group = { members: new Map(), active: null, ranges: new Map() }),
    );
  const own = group;
  own.members.set(self, { fn, item });
  // (늦게 들어왔다 — 지금 가리킨 것과 구간을 받는다.)
  if (own.active)
    fn({ kind: "active", value: own.active.value }, { item, seq });
  for (const [at, held] of own.ranges)
    if (at === rangeAt(item, held.value))
      fn({ kind: "range", value: held.value }, { item, seq });
  return () => {
    if (own.members.get(self)?.fn !== fn) return;
    if (own.active?.from === self)
      sendChartSync(key, self, { kind: "active", value: null });
    for (const { from, value } of [...own.ranges.values()])
      if (from === self)
        sendChartSync(key, self, {
          kind: "range",
          value: { ...value, range: null },
        });
    own.members.delete(self);
    if (own.members.size === 0 && groups.get(key) === own) groups.delete(key);
  };
}

export function sendChartSync(
  key: string,
  from: object,
  message: ChartSyncMessage,
): void {
  const group = groups.get(key);
  const own = group?.members.get(from);
  if (!group || !own) return;
  if (message.kind === "active") {
    // 다른 쪽이 이미 가리키고 있으면 늦은 해제는 버린다.
    if (message.value === null && group.active?.from !== from) return;
    // 가리키는 쪽이 바뀌었다 — 새 쪽에 남은 앞 쪽의 표시를 거둔다 (앞 쪽의 늦은 해제는 위에서 버려진다).
    if (message.value && group.active && group.active.from !== from)
      own.fn({ kind: "active", value: null }, { item: own.item, seq });
    group.active = message.value && { from, value: message.value };
  } else {
    const at = rangeAt(own.item, message.value);
    if (message.value.range === null) group.ranges.delete(at);
    else group.ranges.set(at, { from, value: message.value });
  }
  post(group, from, message);
}

/** 범주 배지의 글자 칸 — 배지를 그리는 chunk (`chartHoverParts.tsx`) 만 읽는다. */

/** 범주 배지의 한 칸에 쌓는 값의 상한 — 넘으면 굴리지 않고 글자만 낸다 (범주가 수천 개여도 배지의 요소 수는 그대로). */
export const CHART_PILL_MAX_ROWS = 60;

const pillParts = (title: string): string[] => {
  const trimmed = title.trim();
  return trimmed === "" ? [""] : trimmed.split(/\s+/);
};

/**
 * 굴리는 이름의 한 칸 안 글자 수 차 상한. 칸의 폭은 그 칸의 가장 넓은 값이라, 길이가 크게 다른 값이 한 칸에 들면 짧은 값
 * 둘레가 넓게 빈다 (「1」 이 「International」 폭의 칸 가운데에 선다) — 그런 이름은 굴리지 않는다.
 */
export const CHART_PILL_LENGTH_SPREAD = 2;

/**
 * 범주 배지의 글자 칸 (참조 `bkm-hov-pill-col`) — 범주 이름을 공백으로 나눈 조각마다 한 칸, 칸에는 그 자리에 오는 값이
 * 처음 나온 순서로 한 번씩 쌓인다 (「Oct 30 · Oct 31 · Nov 1」 → [Oct, Nov] · [30, 31, 1]). 가리킨 범주가 바뀌면 칸마다
 * 그 값의 줄로 굴러 간다.
 *
 * 칸 구조는 날짜처럼 **모양이 같은 이름**에서만 성립한다 — 참조의 배지는 날짜 전용이고 우리 범주는 임의의 글자다. 다음이면
 * null (배지는 굴리지 않고 글자만 낸다 — 가리킨 이름만큼의 폭): 이름이 없다 · 조각 수가 서로 다르다 (짧은 이름이 왼쪽
 * 칸에만 남아 가리킨 자리에서 벗어난다) · 한 칸의 글자 수 차가 `CHART_PILL_LENGTH_SPREAD` 를 넘는다 · 한 칸의 값이
 * `maxRows` 를 넘는다.
 */
export function chartPillColumns(
  titles: readonly string[],
  maxRows: number,
): string[][] | null {
  if (titles.length === 0) return null;
  const parts = titles.map(pillParts);
  const count = parts[0]!.length;
  if (parts.some((own) => own.length !== count)) return null;
  const columns: string[][] = [];
  for (let c = 0; c < count; c += 1) {
    const rows = new Set<string>();
    let shortest = Infinity;
    let longest = 0;
    for (const own of parts) {
      const value = own[c]!;
      const length = [...value].length;
      shortest = Math.min(shortest, length);
      longest = Math.max(longest, length);
      if (longest - shortest > CHART_PILL_LENGTH_SPREAD) return null;
      rows.add(value);
      if (rows.size > maxRows) return null;
    }
    columns.push([...rows]);
  }
  return columns;
}

/** 칸마다 `title` 의 조각이 놓인 줄 (`chartPillColumns` 의 칸 순서) — 칸에 없는 값이면 첫 줄. */
export function chartPillRows(
  columns: readonly (readonly string[])[],
  title: string,
): number[] {
  const parts = pillParts(title);
  return columns.map((rows, c) => Math.max(0, rows.indexOf(parts[c] ?? "")));
}

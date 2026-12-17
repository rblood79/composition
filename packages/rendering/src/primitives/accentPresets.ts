/** Theme Accent 원색 정본. Chart도 같은 표를 읽는다. 기존 순번을 보존하도록 새 프리셋은 끝에 추가한다. */
export const ADAPTIVE_ACCENT_V1 = {
  red: "#CB333B",
  orange: "#E87722",
  yellow: "#F6BE00",
  green: "#00965E",
  turquoise: "#00968F",
  cyan: "#0092BC",
  blue: "#0072CE",
  indigo: "#685BC7",
  purple: "#963CBD",
  pink: "#DA1884",
} as const satisfies Readonly<Record<string, string>>;

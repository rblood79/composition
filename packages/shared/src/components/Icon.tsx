/**
 * Icon Component — Lucide 아이콘 SVG 렌더링
 *
 * ADR-019: Preview/Publish용 React 컴포넌트
 * div 기본 래핑: data 속성·스타일·레이아웃 지원. Label 부품은 phrasing content인 span을 사용.
 */

import {
  createContext,
  createElement,
  memo,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import { useRenderProps } from "react-aria-components/useRenderProps";
import {
  getIconData,
  iconDataPending,
  iconDataVersion,
  subscribeIconData,
  type LucideIconData,
} from "@composition/rendering";

const ICON_SIZE_MAP: Record<string, number> = {
  XS: 16,
  S: 18,
  M: 24,
  L: 36,
  XL: 48,
};

export interface IconProps extends SlotProps {
  iconName?: string;
  elementType?: "div" | "span";
  iconFontFamily?: string;
  size?: "XS" | "S" | "M" | "L" | "XL";
  strokeWidth?: number;
  style?: CSSProperties;
  /** After the default class — `react-aria-Icon <className>`. */
  className?: string;
  children?: ReactNode;
  /** ADR-314 — the wrapper element (S2 `SkeletonWrapper`'s loading animation). */
  ref?: Ref<HTMLElement>;
  [key: string]: unknown;
}
/** (The name before ADR-335 — kept for its importers.) */
export type IconComponentProps = IconProps;

/** ADR-335 §3.6 — a static leaf's Context (S2 `StatusLight` 모양): props for the Icons below. */
export const IconContext =
  createContext<ContextValue<IconProps, HTMLElement>>(null);

/** The glyph (lucide data) — memoized: a list's icons keep theirs while the wrapper re-renders. */
const IconGlyph = memo(function IconGlyph({
  data,
  strokeWidth,
  pxSize,
}: {
  data: LucideIconData;
  strokeWidth: number;
  pxSize: number | string;
}) {
  return (
    // 장식 글리프 — Icon 은 접근 가능한 이름을 싣지 않는다 (이름은 감싼 control 의 aria-label · Breadcrumb
    // 구분자는 RAC 목록 구조가 전달). lucide 기본값과 같다.
    <svg
      aria-hidden="true"
      width={pxSize}
      height={pxSize}
      // catalog가 결정한 glyph 크기는 고정된 part CSS나 flex 축소보다 우선한다.
      // 사용자 크기와 device 변수 모두 Canvas와 같은 값으로 그린다.
      style={{ width: pxSize, height: pxSize, flexShrink: 0 }}
      viewBox={`0 0 ${data.viewBoxSize ?? 24} ${data.viewBoxSize ?? 24}`}
      fill={data.filled ? "currentColor" : "none"}
      stroke={data.filled ? "none" : "currentColor"}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {data.paths.map((d: string, i: number) => (
        <path key={i} d={d} />
      ))}
      {data.circles?.map(
        (c: { cx: number; cy: number; r: number }, i: number) => (
          <circle key={`c${i}`} cx={c.cx} cy={c.cy} r={c.r} />
        ),
      )}
    </svg>
  );
});

/**
 * ADR-335 Phase 1 — Icon as a RAC-shaped static leaf (breakdown §3.6): `IconContext` read with
 * `useContextProps`, `useRenderProps` for the default class. The wrapper passes its `data-*` ·
 * `aria-*` · `role` · `id` · `slot` · `inert` (the required-field indicator's name, a list item's
 * icon slot, a loading Skeleton) — not RAC `filterDOMProps`, which drops `aria-hidden` · `role` ·
 * `slot` · `inert`.
 */
export function Icon(input: IconProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    (input.ref ?? null) as Ref<HTMLElement> | null,
    IconContext,
  );
  const {
    iconName = "circle",
    elementType = "div",
    size = "M",
    strokeWidth = 2,
    style,
    className,
    ref: _ref,
    iconFontFamily: _iconFontFamily,
    children: _children,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className: className ? `react-aria-Icon ${className}` : undefined,
    style,
    defaultClassName: "react-aria-Icon",
    values: {},
  });
  // fontSize 오버라이드 시 iconSize = fontSize
  const styleFontSize =
    style?.fontSize != null
      ? typeof style.fontSize === "number"
        ? style.fontSize
        : parseFloat(String(style.fontSize)) || undefined
      : undefined;
  // (ADR-295 Phase 3b: a device variable font size — `var(--catalog-token-size-icon-<S>)` — sizes the svg
  //   in `em`, so the touch set reaches it.)
  const pxSize: number | string =
    styleFontSize ??
    (typeof style?.fontSize === "string" ? "1em" : undefined) ??
    ICON_SIZE_MAP[size] ??
    24;

  // 없는 이름은 그리지 않는다. 데이터를 기다리는 이름 (`iconDataPending` — 아이콘 전체를 싣지 않는
  //   Publish 가 전체를 부르는 중) 은 상자를 그대로 두고 글리프만 비운다: 도착했을 때 배치가 움직이지
  //   않는다. 설치가 바뀌면 (도착) 다시 읽는다 — Builder · Preview 는 처음부터 전체라 바뀌지 않는다.
  useSyncExternalStore(subscribeIconData, iconDataVersion, iconDataVersion);
  const data = getIconData(iconName, "lucide", size);
  if (!data && !iconDataPending(iconName)) return null;

  // 이름이 필요한 glyph의 role/aria와 data-*·DOM id·slot을 wrapper에 전달.
  //   id 를 통과시키는 이유: 렌더러(preview `renderCatalogDom` / publish `ElementRenderer`)가
  //   `resolveAuthoredDomId` 로 customId → `id` 를 실어 보내는데, 여기서 걸러지면 Icon 만
  //   `#id` 선택자·앵커 대상이 못 된다 (다른 internal leaf 는 `{...rest}` 로 이미 통과).
  const dataProps: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    // `slot` — 목록 항목 안 icon 자식의 역할 (ADR-234 Phase 3, `ListBox.css [slot="icon"]`).
    if (
      key.startsWith("data-") ||
      key.startsWith("aria-") ||
      key === "role" ||
      key === "id" ||
      key === "slot" ||
      // (ADR-314 — S2 `SkeletonWrapper` marks a loading Icon `inert`.)
      key === "inert"
    ) {
      dataProps[key] = value;
    }
  }

  return createElement(
    elementType,
    {
      ref,
      style: renderProps.style,
      className: renderProps.className,
      ...dataProps,
    },
    data ? (
      <IconGlyph data={data} strokeWidth={strokeWidth} pxSize={pxSize} />
    ) : null,
  );
}

/**
 * SearchablePicker — 검색되는 고르기 팝오버 하나 (2026-11-09).
 *
 * `DialogTrigger` + 트리거 (호출부의 RAC `Button`) + `Popover` + `Dialog` + `Autocomplete` (검색이 목록을
 * 거른다 — 입력이 DOM focus 를 갖고 방향키가 목록의 가상 focus 를 옮긴다) + 빌더 `SearchField` +
 * 구역 머리글 목록 (`SearchablePickerSection`). 항목이 많으면 `virtualized` (RAC Virtualizer · 28 행).
 * 목록 Popover 에는 빌더 팝업 목록 정본 class 가 붙는다.
 *
 * 쓰는 곳: Interactions 대상 · 값 고르기, 컴포넌트 교체 · 슬롯 삽입 · instance 속성 (CatalogComponentPicker),
 * 긴 항목 목록의 선택 필드 (`ItemKeysPicker` — 하나 · 여러 개),
 * 글꼴 고르기 (`FontFamilyPicker` — 선택 ✓ (`selectedKey`) · 짧은 목록은 검색 칸 없이 (`searchable`) ·
 * 목록 아래 관리 줄 (`footer`)). 아이콘 고르기 (`IconPickerPopover`) 는 견본 격자라 대상이 아니다.
 *
 * Why: 같은 조합을 세 파일이 따로 조립했고 팝오버 · 검색 · 목록 CSS (여백 · 최대 높이 · 그림자) 도
 * 두 벌 (`interactions-target-*` · `component-swap-*`) 이었다.
 */
import { useRef, type CSSProperties, type ReactNode } from "react";
import { Autocomplete } from "react-aria-components/Autocomplete";
import type { Key } from "react-aria-components/Collection";
import { Dialog, DialogTrigger } from "react-aria-components/Dialog";
import { Header } from "react-aria-components/Header";
import { ListBox, ListBoxSection } from "react-aria-components/ListBox";
import { Popover } from "react-aria-components/Popover";
import { ListLayout, Virtualizer } from "react-aria-components/Virtualizer";
import { useFilter } from "react-aria-components";

import { SearchField } from "../ui/SearchField";
import { BUILDER_POPUP_LIST_CLASS } from "../../styles/modules/builderPopupList";
import "./SearchablePicker.css";

const VIRTUAL_LAYOUT = { rowHeight: 28, headingHeight: 24 };

export interface SearchablePickerProps {
  /** 목록 · Dialog 의 접근 이름 */
  label: string;
  /** 검색 칸의 placeholder · 접근 이름 */
  searchLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 트리거 — RAC `Button` */
  trigger: ReactNode;
  /** 항목을 고르면 — `selectedKey` 가 있으면 선택이 바뀔 때 */
  onAction?: (key: Key) => void;
  /** 현재 값 (선택 ✓) — 주면 단일 선택 목록 (`null` = 고른 것 없음), 없으면 동작 목록 */
  selectedKey?: Key | null;
  /** 여러 개 고르기 — 고른 key 들과 바뀐 뒤의 key 들. 고를 때마다 불리고 팝오버는 열린 채다 */
  selectedKeys?: readonly string[];
  onSelectionKeysChange?: (keys: string[]) => void;
  /** 검색 칸 (기본 켬) — 몇 줄짜리 목록은 훑는 쪽이 빠르다 */
  searchable?: boolean;
  /** 목록 아래 줄 (관리 진입 등) — 구분선 위 */
  footer?: ReactNode;
  placement?: "bottom start" | "bottom end";
  /** 호출부 class (최소 폭 등) — popover · list 에 붙는다 */
  popoverClassName?: string;
  listClassName?: string;
  popoverStyle?: CSSProperties;
  /** 보이는 행만 그린다 (RAC Virtualizer) — 목록은 고정 높이 상자 */
  virtualized?: boolean;
  /** `SearchablePickerSection` 들, 또는 구역 없는 `ListBoxItem` 들 */
  children: ReactNode;
}

export function SearchablePicker({
  label,
  searchLabel,
  open,
  onOpenChange,
  trigger,
  onAction,
  selectedKey,
  selectedKeys,
  onSelectionKeysChange,
  searchable = true,
  footer,
  placement = "bottom start",
  popoverClassName,
  listClassName,
  popoverStyle,
  virtualized = false,
  children,
}: SearchablePickerProps) {
  const { contains } = useFilter({ sensitivity: "base" });
  const listRef = useRef<HTMLDivElement>(null);
  // 걸러진 결과는 처음부터 보인다 — 고른 항목까지 내려간 스크롤이 남으면 결과의 끝이 보였다.
  // 가상 목록은 scroll 이벤트로만 위치를 알고, 모르는 채 걸러지면 옛 위치를 다시 쓴다 (첫 결과가 그려지지
  // 않아 방향키 · Enter 도 듣지 않는다). 브라우저의 이벤트는 다음 프레임이라 여기서 바로 알린다.
  const showFromTop = () => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = 0;
    list.dispatchEvent(new Event("scroll"));
  };
  // 목록은 Popover 안에 그대로 적는다 (변수로 빼면 정적 게이트 (a) 가 Popover 안 ListBox 를 못 본다)
  const listProps = {
    ref: listRef,
    className: `react-aria-ListBox searchable-picker-list${listClassName ? ` ${listClassName}` : ""}`,
    "data-virtualized": virtualized || undefined,
    "aria-label": label,
    // 열면 고른 항목이 보인다 — RAC 가 그 항목에 가상 focus 를 두고 스크롤한다 (DOM focus 는 검색 칸 그대로,
    // 방향키는 그 항목에서 시작). 고른 것이 없으면 맨 위에서 검색 칸만. 검색 칸이 없으면 목록이 DOM focus 를 받는다.
    autoFocus:
      !searchable ||
      (selectedKeys ? selectedKeys.length > 0 : selectedKey != null),
    ...(selectedKeys
      ? {
          selectionMode: "multiple" as const,
          // (Esc 는 팝오버를 닫을 뿐 — RAC 기본은 고른 것을 모두 지운다.)
          escapeKeyBehavior: "none" as const,
          selectedKeys,
          onSelectionChange: (keys: "all" | Set<Key>) => {
            // (⌘A 의 "all" 은 무시한다 — 검색으로 거른 목록인지 전체인지 알 수 없다.)
            if (keys !== "all") onSelectionKeysChange?.([...keys].map(String));
          },
        }
      : selectedKey === undefined
        ? { selectionMode: "none" as const, onAction }
        : {
            selectionMode: "single" as const,
            escapeKeyBehavior: "none" as const,
            selectedKeys: selectedKey === null ? [] : [selectedKey],
            onSelectionChange: (keys: "all" | Set<Key>) => {
              const next = keys === "all" ? undefined : [...keys][0];
              if (next != null) onAction?.(next);
              // 지금 값을 다시 고르면 값은 그대로 두고 닫는다 (RAC 는 해제로 알린다 —
              // `disallowEmptySelection` 이면 아무것도 알리지 않아 목록이 열린 채였다).
              else onOpenChange(false);
            },
          }),
  };
  return (
    <DialogTrigger isOpen={open} onOpenChange={onOpenChange}>
      {trigger}
      <Popover
        className={`react-aria-Popover property-select-popover searchable-picker-popover ${BUILDER_POPUP_LIST_CLASS}${popoverClassName ? ` ${popoverClassName}` : ""}`}
        placement={placement}
        style={popoverStyle}
      >
        <Dialog className="searchable-picker-dialog" aria-label={label}>
          <SearchScope
            enabled={searchable}
            filter={contains}
            onInputChange={showFromTop}
          >
            {searchable && (
              <SearchField
                appearance="control"
                autoFocus
                placeholder={searchLabel}
                aria-label={searchLabel}
              />
            )}
            {virtualized ? (
              <Virtualizer layout={ListLayout} layoutOptions={VIRTUAL_LAYOUT}>
                <ListBox {...listProps}>{children}</ListBox>
              </Virtualizer>
            ) : (
              <ListBox {...listProps}>{children}</ListBox>
            )}
          </SearchScope>
          {footer != null && (
            <div className="searchable-picker-footer">{footer}</div>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/**
 * 검색 칸이 있을 때만 `Autocomplete` — 그 안의 목록은 가상 focus 라 키를 검색 칸에서만 받는다. 칸 없이 감싸면
 * 방향키 · Enter 가 듣지 않는다 (글꼴이 적은 글꼴 목록, 2026-12-29).
 */
function SearchScope({
  enabled,
  children,
  ...search
}: {
  enabled: boolean;
  filter: (text: string, query: string) => boolean;
  onInputChange: () => void;
  children: ReactNode;
}) {
  return enabled ? (
    <Autocomplete {...search}>{children}</Autocomplete>
  ) : (
    children
  );
}

/** 머리글이 있는 구역 — 항목이 없으면 그리지 않는다 */
export function SearchablePickerSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode[];
}) {
  return children.length ? (
    <ListBoxSection id={id}>
      <Header>{title}</Header>
      {children}
    </ListBoxSection>
  ) : null;
}

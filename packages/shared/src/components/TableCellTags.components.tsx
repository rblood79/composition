// Table 셀의 칩 placeholder — `Table.runtime.tsx` 의 `renderTableCellValue` 가 그린다. Table.components.tsx 에
// 두면 runtime 과 components 가 서로를 import 한다 (runtime → 칩, components → renderTableCellValue).
import {
  TagGroup as AriaTagGroup,
  TagList as AriaTagList,
  Tag,
} from "react-aria-components/TagGroup";

import { useComponentStrings } from "../i18n";

/**
 * ADR-159 P5: 셀 값 렌더 — array → read-only TagGroup 칩 placeholder(cap + `+N`),
 * object(record) → 휴리스틱 label 텍스트(구 JSON.stringify 개선). scalar/React element 는
 * 기존 동작 그대로 통과 (BC). 분류는 shared classifyTableCellDisplay 단일 소스 —
 * Skia projection(appendTableRowProjection)과 동일 판정 (G2 대칭).
 */
/**
 * 칩 placeholder 는 별도 컴포넌트다 — `renderTableCellValue` 는 순수 함수라 훅을 못 쓰는데
 * 그룹 이름표(`aria-label`)는 주변 locale 을 따라야 한다. 호출부 서명은 그대로 둔다.
 */
export function TableCellTags({ chips }: { chips: readonly string[] }) {
  const t = useComponentStrings();
  return (
    <AriaTagGroup
      aria-label={t("collectionValue")}
      className="react-aria-TagGroup table-cell-tag-group"
    >
      <AriaTagList className="react-aria-TagList">
        {chips.map((chip, index) => (
          <Tag
            key={`${chip}-${index}`}
            id={`${chip}-${index}`}
            className="react-aria-Tag"
            textValue={chip || `tag-${index + 1}`}
          >
            {chip}
          </Tag>
        ))}
      </AriaTagList>
    </AriaTagGroup>
  );
}

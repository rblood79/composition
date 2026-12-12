const INDENT_PER_DEPTH = 16;

/** Layers는 깊이마다 16px 들여쓴다. 선택 표시는 행과 선택 영역이 담당한다. */
export function LayerIndent({ depth }: { depth: number }) {
  if (depth <= 0) return null;
  return (
    <div
      className="elementItemIndent"
      style={{ width: `${depth * INDENT_PER_DEPTH}px` }}
      aria-hidden="true"
    />
  );
}

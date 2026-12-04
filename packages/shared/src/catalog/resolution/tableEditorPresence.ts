/** 표에서 편집 Form을 소유하는 Cell만 찾는다. 중첩 표와 일반 셀 내용은 탐색하지 않는다. */
export function tableHasEditingForm<T>(
  roots: readonly T[],
  typeOf: (node: T) => string,
  childrenOf: (node: T) => readonly T[],
): boolean {
  const visit = (node: T, insideCell: boolean): boolean => {
    const type = typeOf(node);
    if (type === "Form") return insideCell;
    if (type === "Cell")
      return childrenOf(node).some((child) => visit(child, true));
    if (type !== "TableBody" && type !== "Row") return false;
    return childrenOf(node).some((child) => visit(child, false));
  };
  return roots.some((node) => visit(node, false));
}

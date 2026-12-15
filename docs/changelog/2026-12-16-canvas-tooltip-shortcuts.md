## [Canvas 단축키 — 툴팁 표시 중 복사·붙여넣기·삭제 복구] - 2026-12-16

### Fixed

- **툴팁이 떠 있어도 Canvas에서 선택한 컴포넌트의 복사·붙여넣기·삭제 단축키가 동작합니다.**
  - **Why:** Tooltip도 사용하는 overlay 컨테이너를 모달로 오판해 단축키를 차단했습니다. Builder 모달의 명시적 경계와 `dialog`·`alertdialog`의 `aria-modal` 의미로 판정하며, 모달과 텍스트 입력 중의 차단은 유지합니다.
  - 위치: `apps/builder/src/builder/hooks/useActiveScope.ts`

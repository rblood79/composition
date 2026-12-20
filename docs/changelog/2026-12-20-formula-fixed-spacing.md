## [X 의 남은 고정 여백이 터치 · 밀도를 따른다] - 2026-12-20

### Fixed

- 디자인 시스템 X 의 Step · Timeline 에서 글자와 표식 사이 · 단계(항목) 사이 끝 여백이 터치 기기에서도 커진다 (표식 크기 · 선은 그대로). 단계 · 항목 사이 끝 여백은 식으로 바뀐다 (Step `py`, Timeline `H/2`).
- X 의 TextArea · TokenField 상자 위아래 padding 이 한 줄 입력처럼 터치 기기를 따른다. 터치에서 토큰 칩의 줄 높이가 칩을 따라 커져, 상자가 2px 더 커지거나 칩 글자가 위로 치우치지 않는다.
- X 의 Sheet 버튼 줄 위 여백이 터치 기기에서 커진다 (원본 template 의 고정값을 SheetContent rule 로 옮겼다).
- X 의 팔레트 M Card (User Card · Product Card 포함) 여백이 density 를 따른다 — `spacious` 인 User Card · Product Card 는 16 → 20.
- 기본 스타일의 Sheet 버튼 줄 위 여백(16)은 값은 같고, 이제 Dialog 처럼 테마의 spacing 변수를 따른다.
- 남은 고정 여백을 닫힌 목록으로 검사하는 게이트 `formulaFixedSpacing.test.ts` 추가.

## [X 스타일 컨테이너 — Card · DropZone · Form · Sheet] - 2026-12-20

### Changed

- **X 스타일: 컨테이너 여백 · 간격을 식으로 계산** — Card 는 섹션 여백이 컨트롤 높이의 절반(XS 13 · S 14 · L 18 · XL 20, compact · spacious 는 ∓4), 제목과 설명 · 버튼 사이가 `py`(6 ~ 9). 팔레트의 M Card 는 이미지 정렬 때문에 어느 스타일에서나 여백 16 이고 density 를 따르지 않는다(이전과 같고, X 의 M 값도 16). DropZone 은 바깥 가장자리에서 높이의 절반(S 14 · M 16 · L 18). Form 은 필드 사이가 높이의 절반(14 · 16 · 18 · 20). Sheet 내용은 Dialog 와 같은 식(여백 32 · 사이 16). Accordion 은 행(Disclosure)이 이미 식을 따른다. Spectrum 2 스타일의 화면은 바뀌지 않는다.
- **DropZone 의 여백 · 간격을 스타일이 정한다** — 원본에 적혀 있던 24 · 12 를 지우고 rule 값을 설치 Spectrum 2 (모든 크기 24) 에 맞췄다. Spectrum 2 화면 변화 없음.

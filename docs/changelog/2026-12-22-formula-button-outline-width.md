## [한 벌 X 의 outline Button 이 테두리만큼 넓어진다 — padding 의 뜻을 하나로] - 2026-12-22

### Changed

- **한 벌 X 의 Button · LinkButton 가로 padding 을 테두리 안쪽 거리로 되돌린다** — 2026-12-19 에 fill 과 outline 의 폭을 같게 하려고 가로 padding 을 "바깥 면까지의 거리" (크기 칸 `paddingXEdge: "outer"`) 로 적었지만, Styles 패널에 직접 쓴 padding 은 테두리 안쪽 거리라 X 안에서 padding 의 뜻이 둘이 되고 직접 쓰면 폭이 다시 갈렸다. 이제 rule 값과 직접 쓴 값이 같은 뜻이고, outline 은 S2 와 같이 테두리만큼 (좌우 2px 씩) 넓다. 높이는 고정 치수라 테두리를 안으로 흡수하고, 내용에 맞춘 폭은 테두리를 더한다 (사용자 결정 2026-12-22)
  - 크기 칸 `paddingXEdge` 와 그 계산 (생성 CSS `paddingXCss` · Canvas `catalogPaddingXOuter` · DOM 장치 여백의 테두리 빼기) 을 지웠다. 기본 한 벌 · shadcn 은 바뀌지 않는다

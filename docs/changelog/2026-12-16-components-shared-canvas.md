## [Components에서 Library와 Local을 한 캔버스에 표시] - 2026-12-16

### Changed

- Components 탭에서 Library와 Local을 Pages와 같은 열 수, 방향, 간격으로 배치합니다. Library가 첫 자리이며 두 페이지는 일반 페이지 목록과 게시 대상에서 제외됩니다.
- Navigator에서 페이지를 선택하면 배율을 유지한 채 해당 프레임으로 이동합니다. 캔버스에서 다른 페이지의 헤더나 요소를 선택하면 Navigator와 Layers가 함께 바뀝니다.
- Local이 비어 있을 때 안내용 Frame을 만들지 않습니다. Local의 Body는 새 페이지와 같은 기본값을 사용하며, 기존 프로젝트에서도 자동 생성한 안내 Frame과 기본 그리드 설정을 정리합니다.
- Library와 Local의 외곽에 Pages와 같은 1px 구분선을 표시합니다. 마우스를 올리거나 페이지를 선택하면 해당 상태의 강조선으로 바뀝니다.
- Library 페이지의 기본 배경색을 Surface의 Pasteboard로 변경했습니다. 기존 프로젝트에서 이전 기본 토큰인 Neutral Subtle을 쓰는 Library 배경도 함께 변경됩니다.

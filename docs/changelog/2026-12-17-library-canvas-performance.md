## [Components Library 캔버스 성능 개선] - 2026-12-17

### Performance

- 화면 밖 Grid 안내선과 가림 영역 처리를 줄이고 Components 탭에 포인터나 키보드 포커스가 닿으면 차트 로딩을 시작한다.
- Library 잠금 변경 시 화면을 한 번만 구성하며, 문서와 표시 조건이 유지되면 재진입 시 Library와 Local의 렌더링 데이터를 재사용한다.

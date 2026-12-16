## [ActionBar와 Toolbar의 작업 버튼 정리] - 2026-12-17

### Changed

- ActionBar 오른쪽의 중간 Frame을 제거하고 ActionButtonGroup 인스턴스를 선택 요약 다음에 배치했습니다. 두 영역은 양끝에 정렬됩니다.
- Edit와 Delete는 연필과 휴지통 아이콘으로 표시하고 스크린 리더용 이름은 유지했습니다.
- Tab으로 선택 해제 버튼에서 작업 버튼 그룹으로 이동하고, 그룹 안에서는 좌우 방향키로 버튼 사이를 이동할 수 있습니다.
- ActionButtonGroup은 Cut, Copy, Paste 순서로 각 버튼에 아이콘과 텍스트를 함께 표시합니다.
- Toolbar의 기본 버튼을 굵게, 기울임, 밑줄과 복사, 잘라내기, 붙여넣기 아이콘으로 구성하고 두 그룹 사이에 구분선을 배치했습니다.

### Breaking Changes

- ActionBar, ActionButtonGroup, Toolbar의 원본 구조가 바뀌어 Library 계약 버전을 106으로 올렸습니다. ActionBar 사용 여부와 관계없이 105 이하의 개발용 프로젝트는 열 수 없으며 자동 변환하지 않습니다.

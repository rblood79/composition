## [카드 이미지 레이어와 Design 패널 위치 편집] - 2026-12-16

### Fixed

- UserCard의 Avatar와 ProductCard의 Thumbnail을 선택하면 Absolute가 활성화됩니다. M 크기에서 Avatar는 위 48px, Thumbnail은 위 28px이며 두 이미지 모두 왼쪽 16px입니다. 위치를 편집해도 본문은 움직이지 않습니다.
- Layout 탭의 위치 입력칸은 Absolute에서 상하좌우 모두 편집할 수 있고 Relative에서는 모두 잠깁니다. 원본에서 받은 위치도 인스턴스별로 편집하고 실행 취소할 수 있습니다.
- 방향별 값은 입력칸에 직접 표시하고 중복된 위치 설명을 제거했습니다.
- M 크기에서 기본 Card의 Content는 위·좌우 16px, 아래 0px입니다. UserCard와 ProductCard의 Content는 좌우 16px, 상하 0px입니다. 세 카드의 Footer는 네 면 모두 16px입니다.

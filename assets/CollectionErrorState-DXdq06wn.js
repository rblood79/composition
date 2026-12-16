var e=`/**
 * CollectionErrorState CSS
 *
 * Collection 컴포넌트의 로딩/에러/빈 상태 UI 스타일
 */

/* 공통 상태 컨테이너 */
.collection-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
  border-radius: var(--radius-md);
  background: var(--bg-inset);
  border: 1px solid var(--border);
  color: var(--fg-muted);
  min-height: 80px;
}

/* 크기별 스타일 */
.collection-state.sm {
  padding: var(--spacing-sm);
  gap: var(--spacing-xs);
  font-size: var(--text-xs);
  min-height: 60px;
}

.collection-state.md {
  padding: var(--spacing-md);
  font-size: var(--text-sm);
}

.collection-state.lg {
  padding: var(--spacing-lg);
  gap: var(--spacing-md);
  font-size: var(--text-base);
  min-height: 100px;
}

/* 로딩 상태 */
.collection-loading {
  background: var(--bg-inset);
}

.collection-state-spinner {
  animation: spin 1s linear infinite;
  color: var(--color-primary-500);
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.collection-state-text {
  color: var(--fg-muted);
}

/* 에러 상태 — semantic var 파생 (ADR-193 후속, dark 에서 --negative/--negative-subtle 이 단계를 뒤집는다) */
.collection-error {
  background: var(--negative-subtle);
  border-color: color-mix(in srgb, var(--negative) 35%, transparent);
}

.collection-error-icon {
  color: var(--negative);
}

.collection-error-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-sm);
}

.collection-error-message {
  color: var(--negative-strong);
  font-size: var(--text-sm);
  text-align: center;
  max-width: 200px;
  word-break: break-word;
}

/* 재시도 버튼 */
.collection-error-retry {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-xs);
  padding: var(--spacing-xs) var(--spacing-sm);
  font-size: var(--text-xs);
  color: var(--color-primary-600);
  background: var(--color-white);
  border: 1px solid var(--color-primary-300);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all 150ms ease;
}

.collection-error-retry:hover {
  background: var(--color-primary-50);
  border-color: var(--color-primary-400);
}

.collection-error-retry:active {
  background: var(--color-primary-100);
}

/* 빈 상태 */
.collection-empty {
  background: var(--bg-inset);
  border-style: dashed;
}

.collection-empty svg {
  color: var(--fg-disabled);
}
`;export{e as default};
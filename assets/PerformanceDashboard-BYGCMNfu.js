var e=`/**
 * Performance Dashboard Styles
 * Uses builder-system CSS variables for consistent light/dark theme support
 */

.performance-dashboard {
  position: fixed;
  bottom: 20px;
  right: 20px;
  width: 400px;
  max-height: 600px;
  overflow-y: auto;
  background: var(--bg-raised);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  font-size: var(--text-sm);
  z-index: 9999;
  backdrop-filter: blur(10px);
}

.dashboard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--spacing-md);
  border-bottom: 1px solid var(--border);
  background: var(--bg-overlay);
}

.dashboard-header h3 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--fg);
}

.dashboard-actions {
  display: flex;
  gap: var(--spacing-xs);
}

.action-btn {
  padding: var(--spacing-xs) var(--spacing);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: var(--text-base);
  color: var(--fg);
  transition: all 0.2s;
}

.action-btn:hover {
  background: var(--bg-overlay);
}

.action-btn.active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--fg-on-accent);
}

.dashboard-stats {
  padding: var(--spacing-md);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
}

.stat-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing);
}

.stat-section h4 {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--fg-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--spacing);
}

.stat-item {
  display: flex;
  flex-direction: column;
  padding: var(--spacing);
  background: var(--bg-overlay);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
}

.stat-label {
  font-size: var(--text-xs);
  color: var(--fg-muted);
  margin-bottom: 2px;
}

.stat-value {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--fg);
  font-variant-numeric: tabular-nums;
}

.stat-value.highlight {
  color: var(--informative);
}

.stat-value.success {
  color: var(--positive);
}

.stat-value.error {
  color: var(--negative);
}

.dashboard-footer {
  padding: var(--spacing) var(--spacing-md);
  border-top: 1px solid var(--border);
  background: var(--bg-overlay);
  text-align: center;
}

.elapsed-time {
  font-size: var(--text-xs);
  color: var(--fg-muted);
  font-variant-numeric: tabular-nums;
}

/* Compact mode (간략 모드) */
.performance-dashboard.compact {
  width: 300px;
}

.performance-dashboard.compact .stat-grid {
  grid-template-columns: 1fr;
}
`;export{e as default};
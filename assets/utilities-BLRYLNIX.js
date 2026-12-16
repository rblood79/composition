var e=`/* ============================================
   Utilities CSS — ADR-018 Phase 1
   Shared color derivation patterns for components.
   Uses single custom property + color-mix() to
   derive hover/pressed/focus states automatically.

   :where() ensures specificity 0 — components can
   override without escalation.
   ============================================ */

@layer utilities {
  /* =========================================
     .button-base — Filled Button Color System
     Set --button-color, --button-text on the element.
     Hover/pressed/border are auto-derived.
     ========================================= */
  /* ADR-297 Phase 3 — catalog 노드 (\`[data-catalog-id]\` — Preview · Publish 의 Button · ToggleButton) 는 rule 의
     칠 트리가 상태 색 · 순서의 정본 (생성 \`generated/Button.css\` — Canvas 와 같은 트리). 이 ramp 는 utilities
     layer 라 그 블록을 덮으므로 Builder 자체 버튼 (\`--button-color\` 를 직접 주는 chrome) 에만 건다. */

  /* S2 outline fill style — transparent bg, tinted hover */

  /* RSP 정합: button-base(Button / ToggleButton)의 직계 자식 Icon/Text/Label 이
     부모 color(= --button-text, selected 시 var(--bg))를 상속한다.
     leaf 는 generated Icon.css/Text.css 의 \`.react-aria-Icon[data-variant]\`(0-2-0) 로
     \`color: var(--fg)\`(어두운 전경색)가 고정된다. 이를 확정적으로 이기려면 specificity 가
     0-2-0 보다 커야 한다 → \`:is(.react-aria-Button, .react-aria-ToggleButton)\`(0-1-0) +
     \`.button-base\`(0-1-0) + \`:is(.react-aria-Icon, …)\`(0-1-0) = 0-3-0.
     누락 시 selected ToggleButton 의 자식 텍스트·아이콘이 어두운 채 남아(black) selected
     배경 위에서 묻힌다(2026-06-27 발견 — Button 은 2026-06-26 에 해결, ToggleButton 누락).
     Skia 는 resolveButtonChildColor(ToggleButton 포함)로 동일 상속 → CSS↔Skia 대칭.
     standalone leaf 는 button-base 컨텍스트 한정이라 무영향. */
  :is(.react-aria-Button:where(:not([data-catalog-id]))).button-base
    > :is(.react-aria-Icon, .react-aria-Text, .react-aria-Label) {
    color: inherit;
  }

  /* group member ToggleButton 은 children 을 <span> 으로 감싼다(ToggleButton.tsx — group
     pressed micro-interaction \`> span { scale:0.9 }\` 소비). 그 결과 DOM 이
     \`ToggleButton.button-base > span > (Icon, Text)\` 가 되어 Icon/Text 가 더 이상 직계 자식이
     아니다 → 위 직계 규칙(\`> :is(...)\`) 이 span 을 건너뛰지 못해 inherit 가 끊긴다. span 자체는
     흰색을 자연 상속받지만, Icon/Text leaf 는 generated \`.react-aria-Icon[data-variant]\`(0-2-0)
     의 \`color: var(--fg)\` 가 자연 상속을 막아 selected 배경 위에서 black 잔존했다(2026-06-27,
     group span 도입 commit 195d20d0a 의 부수효과). Skia 는 parent_id 기반(span 은 DOM-only,
     store 트리에 없음)이라 정상 → CSS↔Skia 비대칭. span 경유 경로를 명시해 inherit 복원
     (specificity 0-3-1, generated 0-2-0 을 확정적으로 이김). */
  :is(.react-aria-Button:where(:not([data-catalog-id]))).button-base
    > span
    > :is(.react-aria-Icon, .react-aria-Text, .react-aria-Label) {
    color: inherit;
  }

  /* =========================================
     .indicator — Selection Indicator Color
     Set --indicator-color on the element.
     Used by Checkbox, RadioGroup, Switch.
     ========================================= */
  .indicator {
    --indicator-selected: var(--indicator-color, var(--accent));
    --indicator-hover: color-mix(in srgb, var(--indicator-selected) 85%, black);
  }

  /* =========================================
     .inset — Input Field State System
     Applied to .react-aria-Input / .react-aria-TextArea.
     Parent sets --field-accent + optional --inset-* overrides.
     Handles: hover, focus, invalid, disabled, readonly, placeholder.
     ========================================= */
  .inset {
    background: var(--inset-bg, var(--bg-inset));
    border-color: var(--inset-border, var(--border));
    color: var(--inset-text, var(--fg));

    &::placeholder {
      color: var(--fg-muted);
      opacity: 0.6;
    }
  }

  /* =========================================
     Quiet state — when parent has data-quiet="true"
     Overrides .inset to produce inline minimal look:
     transparent bg/border + bottom underline only.
     Applies to all fields using .inset utility.
     ========================================= */
  [data-quiet="true"] .inset {
    background: transparent;
    border-color: transparent;
    box-shadow: none;
    border-radius: 0;
    border-bottom: 1px solid var(--border);
    outline: none;
  }
}
`;export{e as default};
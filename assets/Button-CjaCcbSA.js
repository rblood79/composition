var e=`@layer components {
  /* 이 시트는 catalog 노드가 아닌 Button (RAC 가 안쪽에 그리는 것) 만 칠한다 — catalog 노드의 모양은
     rule 이 정본이다 (ADR-345 2e-2: border-style · 눌림 그림자는 Button rule 로 옮겼다). \`:where\` 라
     특이도는 그대로다. */
  .react-aria-Button:where(:not([data-catalog-id])) {
    /* Structure — immutable */
    appearance: none;
    align-items: center;
    text-align: center;
    margin: 0;
    outline: none;
    text-decoration: none;

    /* Structure — variable-backed */
    display: inline-flex;
    justify-content: center;
    gap: var(--btn-gap, var(--spacing-sm));
    border: var(--btn-border, 1px solid);
    border-radius: var(--btn-radius, var(--radius-md));
    padding: var(--btn-padding, var(--spacing-xs) var(--spacing-md));
    font-size: var(--btn-font-size, var(--text-sm));
    line-height: var(--btn-line-height, normal);
    cursor: var(--btn-cursor, default);
    transition: var(--btn-transition, none);

    /* Default variant: primary */
    --button-color: var(--fg);
    --button-text: var(--bg);
    --button-border: var(--fg);

    /* Pressed shadow (all variants) */
    &[data-pressed] {
      box-shadow: var(--inset-shadow-sm);
    }

    /* RSP 정합: 직계 자식(Icon/Text/Label)이 button-base color 상속 →
       utilities.css \`.button-base\` 공통 규칙으로 이관(Button + ToggleButton 단일 소스,
       2026-06-27). 0-3-0 specificity 로 generated \`.react-aria-Icon[data-variant]\`(0-2-0)
       를 이긴다. 여기 중복 정의 금지. */

    /* ===== S2 Color Variants ===== */

    &[data-variant="accent"] {
      --button-color: var(--accent);
      --button-text: var(--fg-on-accent);
      --button-border: var(--accent);
    }

    &[data-variant="primary"] {
      --button-color: var(--fg);
      --button-text: var(--bg);
      --button-border: var(--fg);
    }

    &[data-variant="secondary"] {
      --button-color: var(--bg-overlay);
      --button-text: var(--fg);
      --button-border: var(--border);
    }

    &[data-variant="negative"] {
      --button-color: var(--negative);
      --button-text: var(--color-white);
      --button-border: var(--negative);
    }

    &[data-variant="premium"] {
      --button-color: var(--color-purple-600, #7c3aed);
      --button-text: var(--color-white);
      --button-border: var(--color-purple-600, #7c3aed);
    }

    &[data-variant="genai"] {
      --button-text: var(--color-white);
    }

    /* ===== Static Color (RSP S2 staticColor — 유색/이미지 배경 위 고정 흑백 스킴) =====
       fill: bg=static + text=역상 + border=static / outline: text·border=static (bg 는
       outline 투명 유지). hover/pressed 는 .button-base color-mix ramp 가 static 값 기준으로
       그대로 동작. [data-static-color] 중복으로 0-4-0 — generated/Button.css outline
       per-variant(0-3-0)를 로드 순서와 무관하게 이긴다 (publish 앱은 generated 가 수동 CSS
       뒤에 로드되어 동률이 지는 것을 실측, 2026-08-20).
       Skia 대칭: buildCatalogShapes static 블록(opaque-bg 데이터 분기) + resolveButtonChildColor.
       premium · genai 그라데이션은 catalog 칠 트리의 backgroundImage (생성 Button.css — ADR-297 후속 ⑥). */
    &[data-static-color="black"][data-static-color]:not(
        [data-fill-style="outline"]
      ) {
      --button-color: var(--color-black, #000);
      --button-text: var(--color-white, #fff);
      --button-border: var(--color-black, #000);
    }

    &[data-static-color="white"][data-static-color]:not(
        [data-fill-style="outline"]
      ) {
      --button-color: var(--color-white, #fff);
      --button-text: var(--color-black, #000);
      --button-border: var(--color-white, #fff);
    }

    &[data-static-color="black"][data-fill-style="outline"][data-static-color] {
      --button-text: var(--color-black, #000);
      --button-border: var(--color-black, #000);
    }

    &[data-static-color="white"][data-fill-style="outline"][data-static-color] {
      --button-text: var(--color-white, #fff);
      --button-border: var(--color-white, #fff);
    }

    /* ===== Size Variants ===== */

    &[data-size="XS"] {
      --btn-padding: var(--spacing-3xs) var(--spacing-xs);
      --btn-font-size: var(--text-2xs);
      --btn-line-height: var(--text-2xs--line-height);
      --btn-radius: var(--radius-sm);
      --btn-gap: var(--spacing-xs);
    }

    &[data-size="S"] {
      --btn-padding: var(--spacing-2xs) var(--spacing-sm);
      --btn-font-size: var(--text-xs);
      --btn-line-height: var(--text-xs--line-height);
      --btn-radius: var(--radius-sm);
      --btn-gap: 6px;
    }

    &[data-size="M"] {
      --btn-padding: var(--spacing-xs) var(--spacing-md);
      --btn-font-size: var(--text-sm);
      --btn-line-height: var(--text-sm--line-height);
      --btn-radius: var(--radius-md);
      --btn-gap: var(--spacing-sm);
    }

    &[data-size="L"] {
      --btn-padding: var(--spacing-sm) var(--spacing-lg);
      --btn-font-size: var(--text-base);
      --btn-line-height: var(--text-base--line-height);
      --btn-radius: var(--radius-lg);
      --btn-gap: 10px;
    }

    &[data-size="XL"] {
      --btn-padding: var(--spacing-md) var(--spacing-xl);
      --btn-font-size: var(--text-lg);
      --btn-line-height: var(--text-lg--line-height);
      --btn-radius: var(--radius-xl);
      --btn-gap: var(--spacing-md);
    }

    /* ===== Icon-only: square padding (paddingX = paddingY) ===== */

    &[data-icon-only] {
      &[data-size="XS"] {
        --btn-padding: var(--spacing-3xs);
      }
      &[data-size="S"] {
        --btn-padding: var(--spacing-2xs);
      }
      &[data-size="M"] {
        --btn-padding: var(--spacing-xs);
      }
      &[data-size="L"] {
        --btn-padding: var(--spacing-sm);
      }
      &[data-size="XL"] {
        --btn-padding: var(--spacing-md);
      }
    }
  }
}
`;export{e as default};
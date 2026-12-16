var e=`@layer components {
  .react-aria-TagGroup {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-xs);
    font-size: var(--text-sm);
    color: var(--fg);

    /* MIRROR: catalog TagGroup rule \`containerVariants\` (\`label-position\` · \`label-align\`) — TagGroup
       has no generated sheet; the Canvas reads the rule. */
    &[data-label-position="side"] {
      flex-direction: row;
      align-items: flex-start;
    }

    /* S2 labelAlign (2026-10-10): the side label's text alignment. Its width is its text (S2 side
       label column \`auto\`) — the list takes the rest. */
    /* (ADR-259 Phase 3: a label row in the Label's place — the generated sheets' \`partAliases\`.) */
    &[data-label-position="side"]
      > :is(.react-aria-Label, .react-aria-FieldLabel) {
      text-align: var(--form-label-align, start);
      justify-content: var(--form-label-align, start);
    }

    /* (S2 side field: the input area is the rest of the row — \`1fr\`.) */
    &[data-label-position="side"] > .react-aria-TagList {
      flex: 1 1 0%;
      min-width: 0;
    }

    &[data-label-align="end"] {
      --form-label-align: end;
    }
  }

  /* ADR-234 Phase 3c — Tag instance 의 label Text 는 Tag 글자 (크기 · 굵기 · 줄 높이 · 상태별 색) 를 상속한다
     (TabsIndicator.css 의 Tab 규칙과 같은 이유 · Canvas 는 \`itemLabelInheritance.ts\`). */
  /* (The RAC TagGroup is the TagGroup node's styled box — Codex Round 20 H1 — so the chip wrapper's
     catalog \`height: 100%\` resolves against its height; no outer box to fill.) */

  .react-aria-Tag .react-aria-Text.react-aria-Text {
    font-size: inherit;
    font-weight: inherit;
    line-height: inherit;
    color: inherit;
  }

  .tag-list-wrapper {
    display: flex;
    flex-wrap: wrap;
    /* chip 간 gap 정본 = TagList catalog rule (S2 Tag \`margin: 4\` 양쪽 = 8, 크기 무관 — ADR-295 Phase 3c-3c).
       ADR-907 Layer D — Skia projection (appendTagRowProjection → resolveTagListGap) 과 동일 값. */
    gap: var(--spacing-sm);
    align-items: center;
    /* 기본 크기 = catalog TagList (containerStyles.height 100% · sizes[size].minHeight = chip 높이) — Tag 가
       없어도 목록 자리가 보인다 (사용자 지시 2026-09-24). TagList 는 display: contents 라 이 wrapper 가 상자.
       Canvas = implicitStyles taglist 분기 (resolveTagListMinHeight). size 별 min-height 는 아래 selector. */
    height: 100%;
    min-height: 30px;
  }

  .react-aria-TagGroup[data-tag-size="S"] .tag-list-wrapper {
    min-height: 22px;
  }

  .react-aria-TagGroup[data-tag-size="M"] .tag-list-wrapper {
    min-height: 30px;
  }

  .react-aria-TagGroup[data-tag-size="L"] .tag-list-wrapper {
    min-height: 42px;
  }

  .react-aria-TagList {
    display: contents;
  }

  .react-aria-Tag {
    /* Local color variables — variant overrides only these */
    --tag-color: var(--bg-overlay);
    --tag-text: var(--fg);
    --tag-border: var(--border);

    color: var(--tag-text);
    background: var(--tag-color);
    border: 1px solid var(--tag-border);
    forced-color-adjust: none;
    border-radius: var(--radius-md);
    padding: var(--spacing-xs) var(--spacing-md);
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    outline: none;
    cursor: default;

    &:first-child {
      display: flex;
      flex-direction: row;
    }

    &[data-allows-removing] {
      padding-right: var(--spacing-xs);
    }

    display: flex;
    align-items: center;
    white-space: nowrap;
    transition: all 200ms;

    &[data-hovered] {
      border-color: var(--border-hover);
      background: color-mix(in srgb, var(--tag-color) 92%, black);
    }

    /* ADR-140 C1-b: press-scale 0.96 (transition: all 이 scale 포함) */
    &[data-pressed] {
      scale: 0.96;
    }

    /* ADR-297 Phase 3g: a catalog Tag's selected · focus are the TagGroup rule's tree (generated
       \`TagGroup.css\` — state blocks only) — these are Builder widgets'. */

    /* S2 TagGroup (2026-10-10): a selected Tag is neutral — accent when the group is emphasized
       (below). The Tag rule's \`selected\` · \`selectedEmphasized\` (the Canvas). */

    /* chip leading icon (2026-08-21) — itemSchema 의 \`icon\`.
     * 크기는 DOM 고정 14px 관례(remove X 와 동일)이고 Skia 는 Tag rule \`sizes[*].iconSize\`
     * (전 size 14)로 같은 값을 쓴다. 라벨과의 간격 4px 는 rule \`leadingIcon.gap\` 및 layout
     * 폭 계산 상수(TAG_LEADING_ICON_GAP)와 같은 값 — 세 경로가 어긋나면 chip 폭이 발산한다. */
    .tag-leading-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 14px;
      height: 14px;
      font-size: 14px;
      margin-right: 4px;
      flex-shrink: 0;
      color: inherit;
      pointer-events: none;
    }

    /* chip leading avatar (2026-08-21) — itemSchema 의 \`avatar\`(이미지 URL).
     * icon 과 **같은 좌측 슬롯**이라 둘 다 있으면 avatar 만 렌더된다(renderTagLeadingSlot).
     * 지름 16px 는 chip size 와 무관한 고정값 — Skia 는 Tag rule \`leadingAvatar.size\`(16),
     * layout 은 TAG_LEADING_AVATAR_SIZE 로 같은 값을 쓴다(3지점 동기). 간격 4px 도 동일. */
    /* ADR-234 — 정적 항목 (Tag instance) 의 leading slot 자식 (canonical Icon · Avatar) 도 같은 chip 규칙. */
    /* The label gap is the Tag's own flex gap (catalog leading gap 4) — no margin (4e-11). */
    > .react-aria-Icon[slot="icon"] {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      color: inherit;

      & > svg {
        width: 100%;
        height: 100%;
      }
    }

    > .react-aria-Avatar[slot="avatar"] {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }

    .tag-leading-avatar {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      object-fit: cover;
      margin-right: 4px;
      flex-shrink: 0;
      pointer-events: none;
      /* 이미지 로드 전/실패 시 자리표시 — Skia 의 fallback circle 과 대응. */
      background-color: var(--bg-muted);
    }

    /* Remove button styling */
    .tag-remove-btn {
      background: none;
      border: none;
      padding: var(--spacing-2xs);
      margin-left: var(--spacing-2xs);
      color: var(--fg-base);
      transition:
        color 200ms,
        scale 0.15s ease;
      outline: none;
      font-size: var(--text-sm);
      border-radius: 100%;
      aspect-ratio: 1/1;
      height: 100%;
      cursor: pointer;

      &[data-hovered] {
        color: var(--fg-emphasis);
      }

      /* ADR-140 C1-b: remove-button press-scale 0.9 */
      &[data-pressed] {
        scale: 0.9;
      }
    }

    /* ADR-256 Phase 5d — the remove button node (\`Button[slot=remove]\`, the reference's): its box is
       the Tag part rule's (\`manualBoxRules\` Tag — inline), the sheet keeps it from shrinking
       (part-rule layout reaches the DOM through the sheet, as \`[slot=avatar]\`). */
    .react-aria-Button[slot="remove"] {
      flex-shrink: 0;
      /* Its X takes the Tag's color — RAC's run selection recolors it (the Canvas: the item color,
         \`derivedOf\`). Over the Button variant's text color (the generated sheet's condition tree —
         \`--button-text\` stopped reaching catalog nodes with ADR-297 3e, so the X drew white). */
      color: inherit;
    }
  }

  .react-aria-Tag[data-href] {
    text-decoration: none;
    cursor: pointer;
  }

  .react-aria-Tag[data-disabled] {
    border-color: var(--border-disabled);
    color: var(--fg-disabled);
  }

  /* ===== Parent-delegated Color Variants ===== */

  /* S2 \`isEmphasized\`: the group's selected Tags take the accent pair. */

  .react-aria-TagGroup[data-tag-variant="primary"] .react-aria-Tag {
    --tag-color: var(--accent);
    --tag-text: var(--fg-on-accent);
    --tag-border: var(--accent);
  }

  .react-aria-TagGroup[data-tag-variant="secondary"] .react-aria-Tag {
    --tag-color: var(--bg-inset);
    --tag-text: var(--color-white);
    --tag-border: var(--border);
  }

  .react-aria-TagGroup[data-tag-variant="tertiary"] .react-aria-Tag {
    --tag-color: var(--color-purple-600);
    --tag-text: var(--color-white);
    --tag-border: var(--color-purple-600);
  }

  .react-aria-TagGroup[data-tag-variant="error"] .react-aria-Tag {
    --tag-color: var(--negative);
    --tag-text: var(--color-white);
    --tag-border: var(--negative);
  }

  .react-aria-TagGroup[data-tag-variant="surface"] .react-aria-Tag {
    --tag-color: var(--accent-subtle);
    --tag-text: var(--fg);
    --tag-border: var(--border);
  }

  /* ===== Parent-delegated Size Variants ===== */
  /* Tag size variants use the same padding/fontSize/lineHeight scale as Button.
   * Intentional: chips share button sizing. If Button.css [data-size] changes,
   * update here too. (ADR-106-b — formerly @sync F4 annotation) */

  /* Label font-size delegation (LabelSpec sizes: sm=text-xs, md=text-sm, lg=text-md) */
  .react-aria-TagGroup[data-tag-size="XS"] {
    --label-font-size: var(--text-2xs);
  }

  .react-aria-TagGroup[data-tag-size="S"] {
    --label-font-size: var(--text-xs);
  }

  .react-aria-TagGroup[data-tag-size="M"] {
    --label-font-size: var(--text-sm);
  }

  .react-aria-TagGroup[data-tag-size="L"] {
    --label-font-size: var(--text-base);
  }

  .react-aria-TagGroup[data-tag-size="XL"] {
    --label-font-size: var(--text-lg);
  }

  /* chip size 규칙: 실제 표시 TagList(TagGroup 하위) + maxRows 측정용 미러 DOM 양쪽에 적용.
     미러 DOM(hiddenRef, className="react-aria-TagList" + data-tag-size)은 <AriaTagGroup> 밖의
     형제라 \`.react-aria-TagGroup[data-tag-size] .react-aria-Tag\` 셀렉터가 안 걸린다 →
     미러 chip 이 기본(md 근사) 크기로 측정 → 실제(lg 등) 배치와 행 수 불일치 → computeVisibleTagCount
     오산 → 접힘 수렴 실패(lg maxRows 무시 버그). \`.react-aria-TagList[data-tag-size]\` 를 병기해
     미러 chip 도 실제와 동일 size 로 측정. (실제 표시 TagList 는 data-tag-size 없음 → 미러만 매칭.) */
  .react-aria-TagGroup[data-tag-size="XS"] .react-aria-Tag,
  .react-aria-TagList[data-tag-size="XS"] .react-aria-Tag {
    padding: var(--spacing-3xs) var(--spacing-xs);
    font-size: var(--text-2xs);
    line-height: var(--text-2xs--line-height);
    border-radius: var(--radius-sm);

    &[data-allows-removing] {
      padding-right: var(--spacing-3xs);
    }
  }

  .react-aria-TagGroup[data-tag-size="S"] .react-aria-Tag,
  .react-aria-TagList[data-tag-size="S"] .react-aria-Tag {
    padding: var(--spacing-2xs) var(--spacing-sm);
    font-size: var(--text-xs);
    line-height: var(--text-xs--line-height);
    border-radius: var(--radius-sm);

    &[data-allows-removing] {
      padding-right: var(--spacing-2xs);
    }
  }

  .react-aria-TagGroup[data-tag-size="M"] .react-aria-Tag,
  .react-aria-TagList[data-tag-size="M"] .react-aria-Tag {
    padding: var(--spacing-xs) var(--spacing-md);
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    border-radius: var(--radius-md);

    &[data-allows-removing] {
      padding-right: var(--spacing-xs);
    }
  }

  .react-aria-TagGroup[data-tag-size="L"] .react-aria-Tag,
  .react-aria-TagList[data-tag-size="L"] .react-aria-Tag {
    padding: var(--spacing-sm) var(--spacing-lg);
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    border-radius: var(--radius-lg);

    &[data-allows-removing] {
      padding-right: var(--spacing-sm);
    }
  }

  .react-aria-TagGroup[data-tag-size="XL"] .react-aria-Tag,
  .react-aria-TagList[data-tag-size="XL"] .react-aria-Tag {
    padding: var(--spacing-md) var(--spacing-xl);
    font-size: var(--text-lg);
    line-height: var(--text-lg--line-height);
    border-radius: var(--radius-lg);

    &[data-allows-removing] {
      padding-right: var(--spacing-md);
    }
  }

  /* ===== maxRows: Show all / Show less ===== */
  /* Tag와 동일한 크기, 노멀 시 배경 없음, hover 시 Tag 스타일 */
  .tag-show-all-btn {
    width: fit-content;
    background: none;
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    padding: var(--spacing-xs) var(--spacing-md);
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    color: var(--accent-content);
    cursor: pointer;
    outline: none;
    display: flex;
    align-items: center;
    white-space: nowrap;
    transition: all 200ms;

    &:hover {
      background: var(--tag-color, var(--bg-overlay));
      border-color: var(--tag-border, var(--border));
      color: var(--tag-text, var(--fg));
    }
  }

  /* Size-aware: Show all 버튼도 Tag size에 맞춤 */
  .react-aria-TagGroup[data-tag-size="XS"] .tag-show-all-btn {
    padding: var(--spacing-3xs) var(--spacing-xs);
    font-size: var(--text-2xs);
    line-height: var(--text-2xs--line-height);
    border-radius: var(--radius-sm);
  }

  .react-aria-TagGroup[data-tag-size="S"] .tag-show-all-btn {
    padding: var(--spacing-2xs) var(--spacing-sm);
    font-size: var(--text-xs);
    line-height: var(--text-xs--line-height);
    border-radius: var(--radius-sm);
  }

  .react-aria-TagGroup[data-tag-size="M"] .tag-show-all-btn {
    padding: var(--spacing-xs) var(--spacing-md);
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    border-radius: var(--radius-md);
  }

  .react-aria-TagGroup[data-tag-size="L"] .tag-show-all-btn {
    padding: var(--spacing-sm) var(--spacing-lg);
    font-size: var(--text-base);
    line-height: var(--text-base--line-height);
    border-radius: var(--radius-lg);
  }

  .react-aria-TagGroup[data-tag-size="XL"] .tag-show-all-btn {
    padding: var(--spacing-md) var(--spacing-xl);
    font-size: var(--text-lg);
    line-height: var(--text-lg--line-height);
    border-radius: var(--radius-lg);
  }

  /* ===== Descriptions & Errors ===== */

  .react-aria-TagGroup {
    [slot="description"] {
      font-size: var(--text-sm);
    }

    [slot="errorMessage"] {
      font-size: var(--text-sm);
      color: var(--negative);
    }
  }
}
`;export{e as default};
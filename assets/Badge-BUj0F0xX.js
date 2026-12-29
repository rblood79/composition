var e=`/* ============================================================
 * AUTO-GENERATED from catalog Badge — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: simple
 * ============================================================ */

@layer components {

.react-aria-Badge {
  /* Base styles — archetype: simple */
    display: inline-flex;
    align-items: center;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: fit-content;
  display: inline-flex;
  align-items: center;
  justify-content: center;

  /* Default variant */
  background: var(--accent);
  color: var(--fg-on-accent);
  border: var(--border-width-thin) solid transparent;

  /* Default size */
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-thin)) / 2) var(--catalog-token-badge-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  line-height: var(--catalog-token-text-xs--line-height);
  font-weight: 600;
  border-width: var(--border-width-thin);
  min-height: var(--catalog-token-size-height-S);
  gap: var(--catalog-token-badge-gap-S, calc(var(--catalog-token-text-xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Badge:where([data-variant="accent"]) {
  background: var(--accent);
  color: var(--fg-on-accent);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="accent"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--accent-content);
}

.react-aria-Badge:where([data-variant="accent"][data-fill-style="subtle"]) {
  background: var(--accent-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="accent"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="accent"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="informative"]) {
  background: var(--informative-background);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="informative"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--informative);
}

.react-aria-Badge:where([data-variant="informative"][data-fill-style="subtle"]) {
  background: var(--informative-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="informative"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="informative"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="neutral"]) {
  background: var(--fg);
  color: var(--bg);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="neutral"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--fg);
}

.react-aria-Badge:where([data-variant="neutral"][data-fill-style="subtle"]) {
  background: var(--bg-muted);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="neutral"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="neutral"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="positive"]) {
  background: var(--positive-background);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="positive"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--positive);
}

.react-aria-Badge:where([data-variant="positive"][data-fill-style="subtle"]) {
  background: var(--positive-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="positive"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="positive"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="notice"]) {
  background: var(--notice-background);
  color: var(--color-black);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="notice"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--notice);
}

.react-aria-Badge:where([data-variant="notice"][data-fill-style="subtle"]) {
  background: var(--notice-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="notice"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="notice"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="negative"]) {
  background: var(--negative-background);
  color: var(--fg-on-negative);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="negative"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--negative);
}

.react-aria-Badge:where([data-variant="negative"][data-fill-style="subtle"]) {
  background: var(--negative-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="negative"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="negative"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="gray"]) {
  background: var(--hue-gray);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="gray"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-gray);
}

.react-aria-Badge:where([data-variant="gray"][data-fill-style="subtle"]) {
  background: var(--hue-gray-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="gray"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="gray"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="red"]) {
  background: var(--hue-red);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="red"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-red);
}

.react-aria-Badge:where([data-variant="red"][data-fill-style="subtle"]) {
  background: var(--hue-red-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="red"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="red"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="orange"]) {
  background: var(--hue-orange);
  color: var(--color-black);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="orange"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-orange);
}

.react-aria-Badge:where([data-variant="orange"][data-fill-style="subtle"]) {
  background: var(--hue-orange-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="orange"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="orange"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="yellow"]) {
  background: var(--hue-yellow);
  color: var(--color-black);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="yellow"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-yellow);
}

.react-aria-Badge:where([data-variant="yellow"][data-fill-style="subtle"]) {
  background: var(--hue-yellow-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="yellow"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="yellow"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="green"]) {
  background: var(--hue-green);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="green"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-green);
}

.react-aria-Badge:where([data-variant="green"][data-fill-style="subtle"]) {
  background: var(--hue-green-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="green"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="green"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="blue"]) {
  background: var(--hue-blue);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="blue"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-blue);
}

.react-aria-Badge:where([data-variant="blue"][data-fill-style="subtle"]) {
  background: var(--hue-blue-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="blue"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="blue"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="purple"]) {
  background: var(--hue-purple);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="purple"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-purple);
}

.react-aria-Badge:where([data-variant="purple"][data-fill-style="subtle"]) {
  background: var(--hue-purple-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="purple"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="purple"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="indigo"]) {
  background: var(--hue-indigo);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="indigo"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-indigo);
}

.react-aria-Badge:where([data-variant="indigo"][data-fill-style="subtle"]) {
  background: var(--hue-indigo-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="indigo"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="indigo"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="cyan"]) {
  background: var(--hue-cyan);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="cyan"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-cyan);
}

.react-aria-Badge:where([data-variant="cyan"][data-fill-style="subtle"]) {
  background: var(--hue-cyan-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="cyan"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="cyan"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="pink"]) {
  background: var(--hue-pink);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="pink"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-pink);
}

.react-aria-Badge:where([data-variant="pink"][data-fill-style="subtle"]) {
  background: var(--hue-pink-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="pink"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="pink"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="turquoise"]) {
  background: var(--hue-turquoise);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="turquoise"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-turquoise);
}

.react-aria-Badge:where([data-variant="turquoise"][data-fill-style="subtle"]) {
  background: var(--hue-turquoise-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="turquoise"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="turquoise"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="fuchsia"]) {
  background: var(--hue-fuchsia);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="fuchsia"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-fuchsia);
}

.react-aria-Badge:where([data-variant="fuchsia"][data-fill-style="subtle"]) {
  background: var(--hue-fuchsia-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="fuchsia"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="fuchsia"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="magenta"]) {
  background: var(--hue-magenta);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="magenta"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-magenta);
}

.react-aria-Badge:where([data-variant="magenta"][data-fill-style="subtle"]) {
  background: var(--hue-magenta-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="magenta"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="magenta"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="chartreuse"]) {
  background: var(--hue-chartreuse);
  color: var(--color-black);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="chartreuse"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-chartreuse);
}

.react-aria-Badge:where([data-variant="chartreuse"][data-fill-style="subtle"]) {
  background: var(--hue-chartreuse-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="chartreuse"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="chartreuse"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="celery"]) {
  background: var(--hue-celery);
  color: var(--color-black);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="celery"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-celery);
}

.react-aria-Badge:where([data-variant="celery"][data-fill-style="subtle"]) {
  background: var(--hue-celery-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="celery"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="celery"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="seafoam"]) {
  background: var(--hue-seafoam);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="seafoam"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-seafoam);
}

.react-aria-Badge:where([data-variant="seafoam"][data-fill-style="subtle"]) {
  background: var(--hue-seafoam-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="seafoam"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="seafoam"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="brown"]) {
  background: var(--hue-brown);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="brown"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-brown);
}

.react-aria-Badge:where([data-variant="brown"][data-fill-style="subtle"]) {
  background: var(--hue-brown-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="brown"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="brown"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="cinnamon"]) {
  background: var(--hue-cinnamon);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="cinnamon"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-cinnamon);
}

.react-aria-Badge:where([data-variant="cinnamon"][data-fill-style="subtle"]) {
  background: var(--hue-cinnamon-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="cinnamon"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="cinnamon"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge:where([data-variant="silver"]) {
  background: var(--hue-silver);
  color: var(--color-white);
  border-color: transparent;
}

.react-aria-Badge:where([data-variant="silver"][data-fill-style="outline"]) {
  background: transparent;
  color: var(--gray-1000);
  border-color: var(--hue-silver);
}

.react-aria-Badge:where([data-variant="silver"][data-fill-style="subtle"]) {
  background: var(--hue-silver-subtle);
  color: var(--gray-1000);
}

.react-aria-Badge:where([data-variant="silver"][data-static-color="white"]) {
  background: var(--color-white);
  color: var(--color-black);
}

.react-aria-Badge:where([data-variant="silver"][data-static-color="black"]) {
  background: var(--color-black);
  color: var(--color-white);
}

.react-aria-Badge[data-size="XS"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XS) - var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height) - 2 * var(--border-width-thin)) / 2) var(--catalog-token-badge-padding-x-XS, calc(var(--catalog-token-size-height-XS) * 3 / 8));
  font-size: var(--catalog-token-text-2xs);
  border-radius: var(--catalog-token-radius-sm);
  line-height: var(--catalog-token-text-2xs--line-height);
  font-weight: 600;
  border-width: var(--border-width-thin);
  min-height: var(--catalog-token-size-height-XS);
  gap: var(--catalog-token-badge-gap-XS, calc(var(--catalog-token-text-2xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Badge[data-size="S"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-S) - var(--catalog-token-text-xs) * var(--catalog-token-text-xs--line-height) - 2 * var(--border-width-thin)) / 2) var(--catalog-token-badge-padding-x-S, calc(var(--catalog-token-size-height-S) * 3 / 8));
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-control-s);
  line-height: var(--catalog-token-text-xs--line-height);
  font-weight: 600;
  border-width: var(--border-width-thin);
  min-height: var(--catalog-token-size-height-S);
  gap: var(--catalog-token-badge-gap-S, calc(var(--catalog-token-text-xs) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Badge[data-size="M"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-M) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height) - 2 * var(--border-width-thin)) / 2) var(--catalog-token-badge-padding-x-M, calc(var(--catalog-token-size-height-M) * 3 / 8));
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-control-m);
  line-height: var(--catalog-token-text-sm--line-height);
  font-weight: 600;
  border-width: var(--border-width-thin);
  min-height: var(--catalog-token-size-height-M);
  gap: var(--catalog-token-badge-gap-M, calc(var(--catalog-token-text-sm) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Badge[data-size="L"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-L) - var(--catalog-token-text-base) * var(--catalog-token-text-base--line-height) - 2 * var(--border-width-thin)) / 2) var(--catalog-token-badge-padding-x-L, calc(var(--catalog-token-size-height-L) * 3 / 8));
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-control-l);
  line-height: var(--catalog-token-text-base--line-height);
  font-weight: 600;
  border-width: var(--border-width-thin);
  min-height: var(--catalog-token-size-height-L);
  gap: var(--catalog-token-badge-gap-L, calc(var(--catalog-token-text-base) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Badge[data-size="XL"] {
  height: auto;
  padding: calc((var(--catalog-token-size-height-XL) - var(--catalog-token-text-lg) * var(--catalog-token-text-lg--line-height) - 2 * var(--border-width-thin)) / 2) var(--catalog-token-badge-padding-x-XL, calc(var(--catalog-token-size-height-XL) * 3 / 8));
  font-size: var(--catalog-token-text-lg);
  border-radius: var(--catalog-token-radius-control-xl);
  line-height: var(--catalog-token-text-lg--line-height);
  font-weight: 600;
  border-width: var(--border-width-thin);
  min-height: var(--catalog-token-size-height-XL);
  gap: var(--catalog-token-badge-gap-XL, calc(var(--catalog-token-text-lg) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch))));
}

.react-aria-Badge.react-aria-Badge:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Badge {
    forced-color-adjust: auto;
  }
}


  .react-aria-Badge[data-badge]:not([data-dot]) {
    transition: all 200ms;
  }

  .react-aria-Badge[data-badge] > .badge-text {
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: center;
  }

  .react-aria-Badge[data-badge][data-overflow-mode="wrap"] {
    white-space: normal;
  }

  .react-aria-Badge[data-badge][data-overflow-mode="truncate"] {
    white-space: nowrap;
  }

  .react-aria-Badge[data-badge][data-dot] {
    padding: 0;
    border-radius: var(--catalog-token-radius-full);
  }

  .react-aria-Badge[data-badge][data-dot][data-size="XS"] {
    width: 8px;
    height: 8px;
    min-width: 8px;
    min-height: 8px;
  }

  .react-aria-Badge[data-badge][data-dot][data-size="S"] {
    width: 8px;
    height: 8px;
    min-width: 8px;
    min-height: 8px;
  }

  .react-aria-Badge[data-badge][data-dot][data-size="M"] {
    width: 10px;
    height: 10px;
    min-width: 10px;
    min-height: 10px;
  }

  .react-aria-Badge[data-badge][data-dot][data-size="L"] {
    width: 12px;
    height: 12px;
    min-width: 12px;
    min-height: 12px;
  }

  .react-aria-Badge[data-badge][data-dot][data-size="XL"] {
    width: 14px;
    height: 14px;
    min-width: 14px;
    min-height: 14px;
  }

  .react-aria-Badge[data-badge][data-pulsing] {
    animation: badge-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }

  @media (forced-colors: active) {
    .react-aria-Badge[data-badge] {
      border: var(--border-width-thin) solid CanvasText;
    }
  }

  @media (forced-colors: active) {
    .react-aria-Badge[data-badge][data-fill-style="outline"] {
      border: var(--border-width-thick) solid CanvasText;
    }
  }


} /* @layer components */`;export{e as default};
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { generatePageUrl, resolvePageIdByPath, type UrlPage } from "../pageUrl";

/**
 * Property (13248a0f5 — publish navigate): a navigate path that is a page's own URL (as the
 * preview's routes write it: absolute · under its parents) finds that page, with any case, a
 * trailing slash, doubled slashes, a query or a hash; a value in a dynamic segment finds the
 * dynamic page unless a static route has that exact path. Before the fix the published site
 * matched a page by its own slug only — `/products/shoes` found nothing.
 */
interface Spec {
  slug: string;
  absolute: boolean;
  dynamic: boolean;
  children: Spec[];
}
const word = fc.constantFrom("a", "b", "shop", "Shoes", "x-1", "Nike", "about");
const { spec } = fc.letrec<{ spec: Spec }>((tie) => ({
  spec: fc.record({
    slug: word,
    absolute: fc.boolean(),
    dynamic: fc.constantFrom(false, false, false, true),
    children: fc.oneof(
      { depthSize: "small" },
      fc.constant([] as Spec[]),
      fc.array(tie("spec"), { maxLength: 3 }),
    ),
  }),
}));

function build(specs: readonly Spec[]): UrlPage[] {
  const pages: UrlPage[] = [];
  let n = 0;
  const add = (s: Spec, parent: string | null) => {
    const id = `p${++n}`;
    // (An absolute slug ignores its parent; a dynamic one is `:name` and has no children here.)
    const slug = s.dynamic
      ? `:${s.slug.replace(/[^a-zA-Z]/g, "") || "id"}Id`
      : s.absolute
        ? `/${parent ? "abs/" : ""}${s.slug}`
        : s.slug;
    pages.push({ id, slug, parent_id: parent });
    if (!s.dynamic) for (const child of s.children) add(child, id);
  };
  for (const s of specs) add(s, null);
  return pages;
}
const key = (url: string) =>
  url
    .replace(/\/+/g, "/")
    .replace(/(.)\/$/, "$1")
    .toLowerCase();
const url = (page: UrlPage, pages: UrlPage[]) =>
  generatePageUrl({ page, allPages: pages });

/** Sites whose routes are all different paths (as react-router would hold them). */
const sites = fc
  .array(spec, { minLength: 1, maxLength: 4 })
  .map(build)
  .filter((pages) => {
    const urls = pages.map((page) => key(url(page, pages)));
    if (new Set(urls).size !== urls.length) return false;
    // (Two dynamic routes of the same shape would be one route.)
    const shapes = urls
      .filter((u) => u.includes(":"))
      .map((u) => u.replace(/:[a-z]+/g, ":"));
    return new Set(shapes).size === shapes.length;
  });

/** The same path as a person might type it. */
const spelled = (path: string) =>
  fc
    .record({
      upper: fc.array(fc.boolean(), {
        minLength: path.length,
        maxLength: path.length,
      }),
      trailing: fc.boolean(),
      doubled: fc.boolean(),
      tail: fc.constantFrom("", "?x=1", "#top", "?a=b#c"),
    })
    .map(({ upper, trailing, doubled, tail }) => {
      let p = [...path]
        .map((c, i) => (upper[i] ? c.toUpperCase() : c.toLowerCase()))
        .join("");
      if (doubled) p = p.replace("/", "//");
      if (trailing && p !== "/") p += "/";
      return p + tail;
    });

describe("resolvePageIdByPath — a page's own URL finds it (property)", () => {
  it("every static page, however its URL is spelled", () => {
    fc.assert(
      fc.property(
        sites
          .filter((pages) => pages.some((p) => !p.slug.includes(":")))
          .chain((pages) =>
            fc
              .constantFrom(...pages.filter((p) => !p.slug.includes(":")))
              .chain((page) =>
                spelled(url(page, pages)).map((path) => ({
                  pages,
                  page,
                  path,
                })),
              ),
          ),
        ({ pages, page, path }) => {
          expect(resolvePageIdByPath(path, pages)).toBe(page.id);
        },
      ),
    );
  });

  it("a value in a dynamic segment finds the dynamic page unless a static route is that path", () => {
    fc.assert(
      fc.property(
        sites.filter((pages) => pages.some((p) => p.slug.includes(":"))),
        word,
        (pages, value) => {
          const statics = new Map(
            pages
              .filter((p) => !url(p, pages).includes(":"))
              .map((p) => [key(url(p, pages)), p.id]),
          );
          for (const page of pages) {
            const pattern = url(page, pages);
            if (!pattern.includes(":")) continue;
            const path = pattern.replace(/:[A-Za-z]+/, value);
            const want = statics.get(key(path)) ?? page.id;
            expect(resolvePageIdByPath(path, pages)).toBe(want);
          }
        },
      ),
    );
  });
});

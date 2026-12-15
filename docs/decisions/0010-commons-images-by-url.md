# 0010. Show illustrations from Wikimedia Commons by URL

Status: accepted (2026-12-15)

## Decision

- Photos that illustrate glossary terms and lesson steps are not stored in the repository. The
  content names a Wikimedia Commons file (`{ "commons": "<file title>", "alt": "…" }`: the
  curated `image` of a glossary term, which the rules import keeps like `forms`, or a lesson,
  card or question `media`), and the app loads it from `upload.wikimedia.org`, the only external
  image host allowed.
- `attributions.json` (`images`) lists each file once with its original size, author and license
  (public domain, CC0, CC BY or CC BY-SA only). The validator requires an entry for every file the
  content uses, `alt` text and a declared license; `/sources` renders the list.
- The content plugin serves `virtual:pdr-commons-images` (upload path from the MD5 of the title,
  size); `content/commonsImages.ts` builds `src` / `srcset` from Wikimedia's standard thumbnail
  widths (500 and 960 px, the original when it is narrower). Other widths are throttled by
  Wikimedia.
- `components/MediaImage` renders every content image: intrinsic size and aspect ratio reserved
  before loading, `loading="lazy"`, `decoding="async"`, `referrerpolicy="no-referrer"`,
  `crossorigin="anonymous"`, and a placeholder with the alt text when the file cannot load.
- Offline: the service worker caches Commons images on first view (`CacheFirst`, cache
  `commons-images`, 300 entries, 90 days, CORS responses only so no opaque-response padding).
  Unviewed images show the placeholder offline.
- `pnpm content:check-images` (network, outside `pnpm check`) verifies that every listed file
  exists with that size and license and that its thumbnails are served. E2e specs never reach
  Commons: `e2e/fixtures.ts` answers those requests with a local image.

## Why

The user chose not to grow the repository and the precache with photos; Commons gives free
licenses with machine-readable attribution and a stable thumbnail CDN. The cost is that an
illustration needs the network on first view, which the runtime cache and the placeholder
contain.

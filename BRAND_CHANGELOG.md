# World Tourism Brand Changelog

## Brand Rename
- Renamed all visible public & admin references from **World Tourist** / **GlobeTrotter Admin** to **World Tourism** (`worldtourism.in`).
- Updated byline to **World Tourism Desk**.
- Kept single-language (English) scope with no language switcher, i18n library, or `hreflang` tags.

## Color & Typography Tokens (`old -> new`)

| Token / Purpose | Old Value | New Value |
|---|---|---|
| Primary Brand | `#0A3340` / `#6A3483` | `--wt-teal: #0E7C7B` |
| CTA / Highlight | `#D62828` / `#F2B84B` | `--wt-sunset: #F26B3A` |
| Text / Ink | `#10242B` / `#1C1917` | `--wt-ink: #13232F` |
| Page / Section Background | `#F7FAFB` / `#FFF8F1` | `--wt-sand: #FFF6E9` |
| Soft Chip / Divider Fill | `#EEF4F5` / `#DCE6E9` | `--wt-mist: #CDEDEC` |
| Dark UI Primary Teal (Admin) | `#2DD4BF` | `--wt-teal: #3CC4BF` |
| Dark UI Background (Admin) | `#090D16` / `#0F172A` | `--wt-page: #0C171F` |
| Dark UI Surface (Admin) | `#13222A` | `--wt-surface: #13232F` |
| Heading Font | `Mukta` / `Playfair Display` | `Poppins` (700) |
| Body Font | `Mukta` / `Plus Jakarta Sans` | `Inter` (400, 600) |
| Card Radius | `12px` / `28px` | `--wt-radius: 14px` |

## Brand Assets Added (`frontend/public/brand/`)
- `logo-light.svg` (Header light bg: 36px desktop / 30px mobile; Admin login; Admin expanded sidebar)
- `logo-dark-transparent.svg` (Footer dark Ink brand card; Admin dark sidebar)
- `icon.svg` (Admin collapsed sidebar)
- `loader.svg` (64px centered SVG loader across public & admin loading states)
- `favicon.ico`, `site.webmanifest`, `png/icon-16.png`, `png/icon-32.png`, `png/icon-48.png`, `png/icon-64.png`, `png/icon-180.png`, `png/icon-192.png`, `png/icon-512.png`, `png/icon-maskable-512.png`
- `png/og-default-1200x630.png` (Default Open Graph & Twitter card image)

## Files Touched
- `frontend/index.html` — Favicons, manifest, OG/Twitter image, Poppins + Inter font preload, World Tourism title/meta.
- `frontend/package.json` / `frontend/package-lock.json` — Added `recharts` for Admin Dashboard & Analytics charts.
- `frontend/vite.config.js` — Added `vendor-charts` manual chunk.
- `frontend/src/index.css` & `frontend/src/styles/world-tourist.css` — Defined World Tourism CSS variables and `[data-theme="dark"]` tokens.
- `frontend/src/components/BrandLoader.jsx` — New 64px centered `loader.svg` component.
- `frontend/src/components/Header.jsx` — 3-tier header (`#13232F` ticker + `#F26B3A` Latest badge, `logo-light.svg`, search, bookmarks, Google sign-in, Mist/Teal dropdowns).
- `frontend/src/components/Footer.jsx` — 4-column `28px`-radius Sand-to-Mist panel, `logo-dark-transparent.svg` Ink brand card, 2-column Explore Topics, Quick Links, Reach Us `SEND US A MAIL` (`POST /api/v1/auth/contact`), Kalpit Evolution link.
- `frontend/src/components/HeroSection.jsx` — Sunset CTA, Mist category pill, Poppins H1, Top stories card.
- `frontend/src/components/ArticleCard.jsx` — `16:9` (`aspect-video`) image, Mist pill + Teal text, destination chip, like/share/bookmark, Sunset `Read` CTA.
- `frontend/src/components/EditorialGrid.jsx` — Sunset `View More` CTA.
- `frontend/src/components/ArticleDetailPage.jsx` — Breadcrumb, `World Tourism Desk` byline, `AI-generated illustration` caption, Mist Key Takeaways box, sticky desktop TOC, FAQ accordion, tags, optional `Article code: ...`.
- `frontend/src/components/ScrollToTop.jsx`, `frontend/src/components/PrivacyPolicyModal.jsx`, `frontend/src/components/States.jsx` — Updated to World Tourism tokens and copy.
- `frontend/src/views/HomeView.jsx` — Added Guide Sec. 14 blocks: Explore by State, Gujarat Spotlight, International Destinations by continent, Best Places This Month, Festivals Calendar Strip.
- `frontend/src/views/StoriesArchive.jsx` — Restyled 100/page archive with Teal active page pill.
- `frontend/src/App.jsx` — Wired `BrandLoader`, `ReaderLoginModal`, `sendFooterContactMail`, and Home quick-filters.
- `frontend/src/components/AdminLoginView.jsx` — Restyled with `logo-light.svg`, Sand/White/Teal palette, keeping 15-day session & 3-attempt/2-min lockout.
- `frontend/src/admin/AdminShell.jsx`, `frontend/src/admin/api/adminMockService.js`, `frontend/src/admin/pages/*.jsx`, `frontend/src/views/AdminPortal.jsx` — Rebuilt Admin Panel with collapsible sidebar, `Ctrl+K` command palette, status chip, Alerts/Activity bell, and 10 single-responsibility views.

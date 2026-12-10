# Design & Implementation Decisions (`DECISIONS.md`)

1. **Single-Language Scope**: Per user instruction, no language switcher, translation UI, i18n library, `hreflang` tags, or multi-language fonts were added. Only English (`Poppins` 700, `Inter` 400/600) is loaded.
2. **Dark Mode Scope**: Public site defaults to and locks Light mode (`#FFF6E9` Sand, `#0E7C7B` Lagoon Teal, `#F26B3A` Sunset, `#13232F` Ink, `#CDEDEC` Mist). The Admin Panel (`/admin`) defaults to Light mode and includes a Dark mode toggle (`#0C171F` bg, `#13232F` surface, `#3CC4BF` teal, `#FFF6E9` text) in the top-bar profile menu as specified in Step 4.
3. **Footer Brand Logo**: Placed `logo-dark-transparent.svg` inside the `#13232F` Ink brand card in the Footer so the light logo is never placed on a dark surface and the dark-transparent logo sits on an Ink surface.
4. **Site-Specific Home Blocks**: Built "Explore by State", "Gujarat Spotlight", "International Destinations" (by continent), "Best Places to Visit This Month", and "Festivals & Cultural Calendar" directly from the live `/api/v1/publish/feed` data without altering backend routes or schemas.
5. **Recharts Chunking**: Split `recharts` and `d3-*` into a dedicated `vendor-charts` Vite chunk so public readers never download admin chart code.
6. **Missing Admin Endpoints**: Backed Guide Section 17 views that lack FastAPI endpoints using `frontend/src/admin/api/adminMockService.js` (`localStorage`-persisted) and documented every missing endpoint in `ADMIN_API_TODO.md`.

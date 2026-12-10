# Missing Admin Backend Endpoints (`ADMIN_API_TODO.md`)

The rebuilt Admin Panel (`/admin`) is wired to all existing FastAPI endpoints in `app/api/routes/`. Where an endpoint from Guide Section 17 does not yet exist in the backend, `frontend/src/admin/api/adminMockService.js` provides a typed local adapter. Implement the following endpoints in FastAPI to replace the mock adapter:

## 1. Dashboard & System Telemetry
- `GET /api/v1/admin/dashboard/metrics` — Returns 24h hourly publish counts, quality gate pass/fail reason breakdown, API key pool health (`provider`, `masked_key`, `rpm`, `tpd_left`, `status`), server health (`cpu_pct`, `ram_used_gb`, `disk_pct`), and active system alerts.
- `POST /api/v1/admin/alerts/{alert_id}/ack` — Acknowledge an alert from the top-bar bell.

## 2. Article Actions & Hero Pinning
- `POST /api/v1/articles/{article_id}/pin` — Pin/unpin an article to the homepage hero (`pinned_until` timestamp, max 48h).
- `POST /api/v1/articles/{article_id}/regenerate` — Regenerate article body while preserving `slug` and `article_code`.
- `POST /api/v1/articles/{article_id}/image` — Replace featured image (upload, stock search pick, or AI prompt regeneration).
- `POST /api/v1/articles/bulk` — Bulk archive (with `410 Gone` reason), bulk category change, or bulk image re-run.
- `POST /api/v1/articles/{article_id}/reject` — Mark a held (`needs_review`) article as `rejected`.

## 3. Bulk Brief Generation
- `POST /api/v1/workflow/bulk` — Accept up to 50 one-line briefs and enqueue them for sequential/background generation.

## 4. Categories & Tags Management
- `GET /api/v1/admin/categories` — List categories with `order`, `parent_id`, `is_default`, `show_in_menu`, `daily_share_pct`, `seo_intro`.
- `POST /api/v1/admin/categories` — Create category.
- `PATCH /api/v1/admin/categories/{id}` — Rename, reorder, set default, toggle menu visibility, or update daily share %.
- `POST /api/v1/admin/categories/merge` — Merge `source_id` into `target_id` and reassign articles.
- `DELETE /api/v1/admin/categories/{id}?reassign_to={target_id}` — Reassign articles and delete category.

## 5. Media Library
- `GET /api/v1/admin/media?licence=Pixabay|Pexels|AI|Own` — List media assets with licence metadata and usage count.
- `PATCH /api/v1/admin/media/{id}` — Update `alt_text` or replace media file.

## 6. Pipeline & Topic Matrix
- `GET /api/v1/admin/pipeline/live` — Current active attempts per stage.
- `GET /api/v1/admin/pipeline/runs` — Searchable `PipelineRuns` log with token counts, latency, and errors.
- `GET/PATCH /api/v1/admin/pipeline/sources` & `POST /api/v1/admin/pipeline/sources/{id}/test` — Manage and test RSS/API connectors.
- `GET/POST /api/v1/admin/pipeline/topic-matrix` — View open/used counts per angle and add entities.
- `GET /api/v1/admin/pipeline/dedup-report` — Daily L1–L4 de-duplication counts.

## 7. Source Requests
- `GET /api/v1/admin/source-requests` — List reader source requests (`new`, `sent`, `rejected`).
- `POST /api/v1/admin/source-requests/{id}/send` — Email stored sources to requester.
- `POST /api/v1/admin/source-requests/{id}/reject` — Reject request with reason.

## 8. Settings & Users
- `GET/PATCH /api/v1/admin/settings` — Persist General, Publishing, Hero, Integrations (masked), Notifications, and Ads (`ads.txt` + slot toggles).
- `GET/POST/PATCH /api/v1/admin/users` — Manage admin users, roles (`Owner`, `Editor`, `Viewer`), TOTP status, and login history.

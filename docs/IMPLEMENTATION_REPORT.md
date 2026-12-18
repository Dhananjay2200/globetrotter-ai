# WorldTourism integration report

## Scope and evidence

Baseline 6de815c. Read [the comparison and implementation plan](TOURISM_PLAN.md) and [the recursive source inventory](source-inventory.json) for the three projects. Static source discovery covered 161 WorldGame, 141 Verdicts and 135 Tourism files, with focused reviews of executable paths. Route counts include decorators and do not establish that third-party accounts or deployed instances work. No credentials, generated bundles or dependency trees are included. Both reference checkouts stayed read-only. The existing scheduler_service.py changes belong to the original working tree.

## Delivered

| Capability | Previous state and design choice | Result |
|---|---|---|
| Travel planning | Tourism already had geographic balancing, research, writing, SEO and scheduled publishing. WorldGame rotates subtopics and Verdicts persists desk decisions. | The category editor persists to SystemSetting. Daily published totals in India time drive target shares and the next theme. Existing articles retain their categories. Discovery still uses tourism sources. Shares are goals, with rounding and quality rejections affecting actual counts. |
| Quality | Existing model grader and duplicate checks lacked reliable failure reporting. | Reject incomplete scoring or missing research evidence. Record source and topic decisions, check five-word body overlap against up to 500 recent articles and check title or slug. Display recent blocks separately from repeated database values. These checks cannot establish factual accuracy. |
| AI and generation | Original single model and blocking workflow route | Configurable NVIDIA, Groq, secondary NVIDIA fallback. Independent LangGraph executions avoid retained memory snapshots. Original POST /api/v1/workflow/run remains. POST /api/v1/workflow/jobs returns 202 and GET /api/v1/workflow/jobs/{job_id} reports the owner's result. Identical active requests share a job. Manual generation defaults to review. |
| Images | Photo search could select a previously used URL or unlicensed fallback | Prioritize destination queries on Unsplash, Pexels, Wikimedia and Openverse. Exclude known URL variants before limiting. Preserve the previous gallery if a replacement fails. Optional Workers AI fallback validates image bytes, compresses to WebP and labels illustrations. Media supports missing-cover filtering and replacement. License metadata and visual relevance still need editorial verification. |
| Operations | Simulated admin panels | Dashboard and Pipeline read SQL metrics, publishing history and host usage. Provider checks are manual and can consume credits. Unknown key names are marked untested. Local traffic remains available alongside optional GA4. |
| Identity | Existing owner login and team directory | Optional owner email OTP. Owner binds usernames to team records. Team login uses a separate shared team password and per-member email verification. Masked address, five-minute expiry, limited attempts and resend delay. Role checks run on the server. Existing TOTP enrollment is separate. Source request rejection sends email and delivery failure leaves the request pending. |
| Language | Reference translation services adapted for guides | 14 candidate languages and English original. Reader choice persists locally. Opening a published guide translates uncached content. Homepage lead and grid reuse cached titles and summaries. Content changes invalidate the associated fingerprint. Lecto with positive allowance takes precedence. Google uses a separate monthly cap. No automatic paid failover. |

The new /api/v1/travel/admin endpoints cover categories, metrics, providers, ga4 and media. Public travel routes cover languages, translations, articles/{article_id}/translation/{language} and illustrations/{digest}.webp. The old admin mock module is unused. Existing deployment and public reader authentication remain in place.

## Configuration and data

Use a separate virtual environment and a disposable local database. Preserve the original .env. For a new installation start from .env.example. Set DATABASE_URL, ADMIN_USERNAME, ADMIN_PASSWORD, JWT_SECRET_KEY and ALLOWED_HOSTS explicitly. Use unique random secrets. Set AUTO_START_AUTOMATION=false and verify any persisted scheduler state before starting with an existing database. Keep provider credentials empty for offline testing. Build without a frontend API override for same-origin use.

* Install psutil >=5.9 and Pillow >=10.4 through requirements.txt. No new frontend runtime dependency. The optional browser smoke script requires Playwright and Chromium.
* AI uses NVIDIA_API_KEY, NVIDIA_BASE_URL and NVIDIA_MODEL_NAME. Optional GROQ_API_KEY, GROQ_MODEL and NVIDIA_FALLBACK_MODEL enable fallback. Existing travel sources retain their settings.
* Optional CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and CLOUDFLARE_IMAGE_MODEL enable generated illustrations. UNSPLASH_ACCESS_KEY and PEXELS_API_KEY configure photo search.
* GA4_PROPERTY_ID and GOOGLE_APPLICATION_CREDENTIALS require reporting access. Store credentials outside web and Git directories. GOOGLE_CLIENT_ID is for reader sign-in.
* LECTO_API_KEY and LECTO_CHARACTER_LIMIT control cumulative usage. GOOGLE_TRANSLATE_API_KEY and GOOGLE_TRANSLATE_MONTHLY_CHARS control monthly usage. Zero disables new translations. Reservations include failed requests. Configure provider-side limits too.
* ADMIN_EMAIL and ADMIN_EMAIL_OTP enable owner challenges. Set TEAM_PASSWORD distinct from the owner's password for team access. Configure SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM_EMAIL and SMTP_USE_TLS first. CONTACT_TO_EMAIL is for inquiries. Test delivery in staging before requiring OTP. Rotate the JWT secret when invalidating existing sessions.

Startup metadata creation adds travel_article_translations, travel_illustrations, travel_desk_logins, travel_desk_challenges, admin_generation_jobs and travel_duplicate_decisions. Existing system_settings holds tourism_categories_v1 and usage counters. No destructive migration or production database operation was run. Back up and review schema creation permissions on staging. Retain the additive tables for rollback.

## Run from the project root in PowerShell

Use Python 3.11+ with a compatible Node installation. Set the shell overrides below for an isolated preview. Do not initiate generation or enable the scheduler in preview.

~~~powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run lint
python -B -m unittest test_travel_desk
$env:APP_ENV="testing"
$env:DATABASE_URL="sqlite:///./tourism-preview.db"
$env:AUTO_START_AUTOMATION="false"
$env:ALLOWED_HOSTS="127.0.0.1,localhost"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

Open http://127.0.0.1:8000/app and /admin. The API serves frontend/dist. In a separate shell with Playwright available run node smoke_travel_ui.cjs from the project root. PW_ENTRY can point at a local Playwright installation.

## Validation and remaining work

13 isolated unittest cases passed with temporary SQLite and blocked network. They cover rotation, translation caching and limits, team and owner access, photo preservation, duplicate selection, generation modes, evaluation failure, traffic and mail, overlap, scheduler publication gating, simulated provider and GA4 errors, generated image storage and model configuration. Existing auth and dual frontend diagnostics passed in isolation. Nine FastAPI smoke checks returned 200 including authenticated cache flush on the test instance. Vite built and lint exited 0 with warnings including React effect state updates. Chromium with intercepted fixtures exercised seven admin pages and verified Gujarati selection rendered a cached homepage title. These are separate frontend and API checks. No full connected browser session, real email, paid generation, actual publishing, or production deployment was tested. Other repository scripts can trigger external services and were excluded.

Before production test PostgreSQL advisory locks and concurrent delivery, run permission and rate-limit reviews, verify external accounts and SMTP, and configure TLS and host restrictions. The admin route remains /admin. A separate admin hostname requires infrastructure configuration. BackgroundTasks does not resume after process loss. Inspect outstanding jobs before retrying after an hour. Add durable workers and retention for sustained traffic. URL scanning grows with library size and concurrent image assignments can race. Add indexed image identities and stress-test before scaling. Translation covers articles and cached cards, not the entire interface. Special regional sections use original text. No full feature parity or production readiness certification is implied.

## File manifest

- Modified .env.example
- Modified app/api/routes/admin_ops.py
- Modified app/api/routes/analytics.py
- Modified app/api/routes/auth.py
- Modified app/api/routes/topics.py
- Modified app/api/routes/workflow.py
- Modified app/config.py
- Modified app/database/models.py
- Modified app/graph/nodes/image_search.py
- Modified app/graph/workflow.py
- Modified app/llm.py
- Modified app/main.py
- Modified app/services/discovery_service.py
- Modified app/services/evaluator_service.py
- Modified app/services/image_service.py
- Modified frontend/src/admin/pages/AnalyticsPage.jsx
- Modified frontend/src/admin/pages/CategoriesPage.jsx
- Modified frontend/src/admin/pages/DashboardPage.jsx
- Modified frontend/src/admin/pages/GeneratePage.jsx
- Modified frontend/src/admin/pages/MediaPage.jsx
- Modified frontend/src/admin/pages/PipelinePage.jsx
- Modified frontend/src/admin/pages/SourceRequestsPage.jsx
- Modified frontend/src/admin/pages/UsersPage.jsx
- Modified frontend/src/components/AdminLoginView.jsx
- Modified frontend/src/components/ArticleDetailPage.jsx
- Modified frontend/src/services/api.js
- Modified frontend/src/views/AdminPortal.jsx
- Modified frontend/src/views/HomeView.jsx
- Modified requirements.txt
- Modified test_dual_frontend.py
- Added app/api/routes/travel_desk.py
- Added app/services/desk_login.py
- Added app/services/ga4.py
- Added app/services/provider_health.py
- Added app/services/translation.py
- Added app/services/travel_desk.py
- Added app/services/travel_media.py
- Added docs/IMPLEMENTATION_REPORT.md
- Added docs/TOURISM_PLAN.md
- Added docs/source-inventory.json
- Added frontend/src/admin/api/useDesk.js
- Added frontend/src/components/GuideLanguage.jsx
- Added smoke_travel_ui.cjs
- Added test_travel_desk.py

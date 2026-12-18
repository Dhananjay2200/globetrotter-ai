# Tourism integration plan and baseline
Inventory of tracked source, workflows, tests and documentation before changes is in source-inventory.json. It excludes secrets, dependencies, generated static bundles and binary assets. Counts are static route declarations, not proof of runtime availability.

| Area | WorldGame | Verdicts | Tourism baseline and decision |
|---|---|---|---|
| API and UI | FastAPI, React, 100 route declarations | FastAPI, React, 96 | 71, FastAPI + Vite React, keep existing paths and dashboard theme |
| Data | GameTopic, GameArticle, GenerationJob | VerdictTopic, VerdictArticle, DeskDecision | Topic, Article, ResearchSource, ImageAsset and PublishingJob are normalized. Keep existing FKs and idempotency. |
| Rotation | topic_cycles and subcategories | desk_report and persisted subtopics | category editor uses browser mock service, scheduler balances historical topics. Connect through SystemSetting and daily published counts. |
| Pipeline | graph, evaluation, dedup_report | graph, desk_dedup, revisions | preserve destination canonical and semantic checks, writer, SEO, research and quality gate. Replace simulated operational metrics. |
| Discovery | games, ESPN and feeds | court search and India map | keep Wikivoyage, geography, travel news, Tavily and Wikipedia. Never use a sports or case catalog. |
| Providers | model fallback and health | provider_health and mail_transport | single ChatOpenAI factory, configuration badges. Add optional fallback and distinguish real checks from configuration. |
| Images | identity and provider selection | identity, legal illustration | keep licensing and attribution, avoid repeat covers and partial replacements. No legal or game art. |
| Readers | GA4 and translations | GA4, quota and fingerprint cache | retain local analytics and Google reader login. Add optional GA4 reports and on-demand translation. |
| Access | owner and team enrollment | email challenge and team binding | Tourism has password tokens, lockouts and team TOTP records. Avoid changing working identity or public routes without compatibility. |
| Deployment | service scripts | service scripts | keep Tourism Docker, nginx, environment and scheduler leadership. Do not start automation or deploy during validation. |

## Implementation order
1. Isolate database tests, preserve pre-existing scheduler edits, centralize admin operations and reporting.
2. Wire saved category and destination rotations through discovery and the public taxonomy. Preserve category names on existing articles.
3. Improve model resilience, image selection and quality reporting. Add optional reader services using existing credentials conventions.
4. Connect admin and reader UI. Validate locally with synthetic records and blocked network. Report gaps, migration and run steps.

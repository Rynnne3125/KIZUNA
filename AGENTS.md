# KIZUNA Agent Instructions (`AGENTS.md`)

Read this file before planning, editing, or reviewing code in the KIZUNA repository.

## 1. Project Context & Architecture
- **Product:** KIZUNA — Cross-platform Japanese learning ecosystem (Web PWA + Capacitor Android + Desktop Admin Portal).
- **Frontend:** `frontend/` — React 18.3, TypeScript, Vite 5, Tailwind CSS, Radix UI, Tremor, Firebase Web SDK, Capacitor 6.2 (`com.kizuna`).
- **Backend:** `backend/` — Java 21, Spring Boot 3.4.2, Spring Security (stateless JWT via JJWT 0.12.6), Gradle, Firebase Admin / Firestore, Google Gemini REST API (`gemini-3.5-flash-lite` default).
- **Master Curriculum Seed:** `docs/KIZUNA_NEJ_SEED_DATA.json` (34 stages, 182 milestones `ms_minna_b01`..`ms_n3_*`, 330 quests).

## 2. Hard Constraints (Never Violate)
1. **Never commit secrets or private keys:** Never track `.pem`, `.key`, `.env`, `firebase-service-account.json`, or `google-services.json`. Use environment variables (`KIZUNA_JWT_SECRET`, `GEMINI_API_KEY`, `VITE_FIREBASE_*`).
2. **Respect production profiles:** Never enable `kizuna.security.seed-demo-users=true` in `application-prod.yml` or hardcode production credentials.
3. **Preserve data isolation:** User learning progress (`user_progress`, `user_srs_items`) must never mutate master curriculum collections (`stages`, `milestones`, `milestone_quests`).
4. **Enforce AI guardrails:** Every Gemini call must honor the daily budget limit, concurrency semaphore, timeout fallback, and curriculum whitelist validation on both backend and frontend.
5. **Keep TypeScript & CSS tokens consistent:** Follow the color/typography tokens in `docs/02_UX_UI_DESIGN_SYSTEM.md` and `frontend/src/index.css`. Avoid creating new monolithic >600-line React components.
6. **Keep documentation grounded in code:** Update docs (`README.md`, `docs/*`) whenever endpoints, models, or UI flows change. Write documentation in clear, natural human prose without decorative emoji spam.

## 3. Verification & Testing Rules
- **Backend:** Run from repo root or `backend/`:
  ```powershell
  cd backend; .\gradlew.bat test
  ```
- **Frontend:** Run from `frontend/`:
  ```powershell
  cd frontend; npx tsc --noEmit; npm test; npm run build
  ```
- **Testing Philosophy:**
  - Prefer **End-to-End (E2E) tests** (Playwright for Web in `frontend/tests/e2e/`, Maestro for Android in `mobile-e2e/`) as the primary mechanism to verify user and admin flows, producing verifiable artifacts (HTML report / traces / screenshots).
  - Never write rubber-stamp unit tests after writing code just to inflate coverage. When isolated tests are needed, define failure modes and edge cases first, then implement.
  - Never disable tests in Docker/CI without keeping an automated test gate (`./gradlew test`) in CI.

## 4. Available Project Skills & Subagent Roles
- `.agents/skills/code-review/SKILL.md` — Security, RBAC, architecture, and diff review checklist.
- `.agents/skills/api-designer/SKILL.md` — Spring Boot REST `/api/v1/**` & `ApiResponse<T>` design and OpenAPI sync.
- `.agents/skills/anti-slop-ui/SKILL.md` — Design system token adherence, responsive mobile-first & dark-mode checks.
- `.agents/skills/e2e-verification/SKILL.md` — Playwright & Maestro E2E execution and evidence reporting.
- `.agents/skills/document-specialist/SKILL.md` — Human-style technical documentation across all 7 required doc types.
- `.agents/subagents/` — Predefined subagent role definitions for parallel review, E2E verification, and doc synchronization.

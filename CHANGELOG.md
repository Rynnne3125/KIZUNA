# Changelog

All notable changes to KIZUNA are documented in this file.

## [Unreleased] - 2026-12-14
### Security & Production Hardening
- Removed tracked SSH key `backend/src/main/resources/kizuna-key.pem` from Git and updated `DEPLOYMENT_GUIDE.md` to reference external `~/.ssh/` key storage.
- Externalized `KIZUNA_JWT_SECRET`, `KIZUNA_SEED_DEMO_USERS`, and `KIZUNA_CORS_ALLOWED_ORIGINS` in `backend/src/main/resources/application.yml` and added `application-prod.yml`.
- Restricted `LoginPage.tsx` localhost quick-admin shortcut strictly to `import.meta.env.DEV`.
- Added version-controlled `firestore.rules` and `firestore.indexes.json` referenced in `firebase.json`.

### Testing, CI & Agentic Setup
- Fixed 4 failing tests in `BackendFullRbacAndProgressIntegrationTest.java` by aligning milestone IDs with `docs/KIZUNA_NEJ_SEED_DATA.json` (`ms_minna_b01`, `ms_minna_b02`).
- Added `AGENTS.md`, `.agents/skills/*`, `.agents/subagents/*`, `.github/pull_request_template.md`, and `.github/workflows/ci.yml`.
- Added Playwright Web E2E configuration/tests (`frontend/tests/e2e/`) and Maestro Mobile E2E flows (`mobile-e2e/`).

### Documentation & Design Tokens
- Fixed Tailwind/CSS `--primary` token collision in `frontend/src/index.css` to match `#059669` Matcha Primary.
- Added `docs/api/openapi.yaml`, `docs/USER_GUIDE.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, and `docs/adr/0001-hybrid-architecture-and-ai-guardrails.md`.
- Synchronized `README.md` and `docs/01..06` with current codebase ground truth.

## [3.1.0] - 2026-11-23
### Added
- Spring Boot `adminApiClient` integration for Admin Portal with automatic Firestore fallback (`#28`).
- AI Placement Monitor, runtime Gemini config management, Anti-Cheat anomaly scanner, Bulk CSV import/export, and System Maintenance settings.
- Quest 4 AI Sensei sentence evaluation and learner appeal workflow (`AiSenseiController`, `aiSenseiService`).
- Real-day streak calculation and Android APK releases (`v1.0.4`–`v1.0.10`).

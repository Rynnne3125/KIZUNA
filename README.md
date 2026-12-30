# KIZUNA (絆) — Cross-Platform Japanese Learning Platform

KIZUNA is a cross-platform Japanese learning ecosystem combining a React + TypeScript web application (packaged for Android via Capacitor 6.2) with a Spring Boot 3.4 backend, Google Cloud Firestore sync, and controlled Google Gemini AI assessment and sentence evaluation.

## Architecture Overview

- **Frontend (`frontend/`):** React 18.3, TypeScript, Vite 5, Tailwind CSS, Radix UI, Tremor charts, Firebase Web SDK, and Capacitor Android (`com.kizuna`).
- **Backend (`backend/`):** Java 21 LTS, Spring Boot 3.4.2, Spring Security stateless JWT (`JJWT 0.12.6`), Firebase Admin SDK, and Google Gemini REST integration (`gemini-3.5-flash-lite` default).
- **Curriculum Seed (`docs/KIZUNA_NEJ_SEED_DATA.json`):** 34 stages, 182 milestones (`ms_minna_b01`..`ms_n3_*`), 330 milestone quests, vocabulary, kanji, grammar, and JLPT N5–N1 exam catalogs.
- **Hybrid Resilience:** Spring Boot serves authoritative RBAC, AI guardrails, and telemetry; when offline or running without backend credentials, the client falls back cleanly to Firestore/IndexedDB and deterministic local evaluators.

## Repository Structure

```text
KIZUNA/
├── .agents/                  # Project AI skills & predefined subagent roles
├── .github/                  # CI workflow (ci.yml) and PR template
├── backend/                  # Spring Boot 3.4 API & integration tests (port 3000)
├── docs/                     # PRD, Design System, ERD, Architecture, User Guide, Reports
│   ├── api/openapi.yaml      # OpenAPI 3.0 specification
│   └── adr/                  # Architecture Decision Records
├── frontend/                 # React + Vite web client, Capacitor Android, Playwright E2E
├── mobile-e2e/               # Maestro Android E2E flows
├── AGENTS.md                 # Repository rules and verification workflow for AI agents
├── CHANGELOG.md              # Release and change history
├── CONTRIBUTING.md           # Developer onboarding, branching, and verification guide
├── DEPLOYMENT_GUIDE.md       # AWS EC2 + Docker Compose + HTTPS deployment runbook
├── docker-compose.yml        # Full-stack containerized deployment
├── firebase.json             # Firebase Hosting, Firestore rules, and index config
├── firestore.rules           # Firestore collection-level security rules
└── firestore.indexes.json    # Firestore composite indexes
```

## Quick Start

### 1. Run with Docker Compose
```powershell
$env:GEMINI_API_KEY="your_gemini_api_key"
docker compose up -d --build
```
- Frontend Nginx UI: `http://localhost:8080`
- Backend API (proxied via `/api/` or port `3000`)

### 2. Run Locally (Development)

**Backend (Java 21 + Gradle Wrapper):**
```powershell
cd backend
.\gradlew.bat bootRun
```
Backend listens on `http://localhost:3000`. In development (`kizuna.security.seed-demo-users: true`), default test accounts are seeded (`admin` / `admin123` for `ROLE_ADMIN`, `user` / `user123` for `ROLE_USER`). Disable demo seeding and require `KIZUNA_JWT_SECRET` in production using `--spring.profiles.active=prod`.

**Frontend (Node.js 20+):**
```powershell
cd frontend
cp .env.example .env
npm ci
npm run dev
```
Development server runs at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:3000`.

### 3. Deploy Web & Rules to Firebase
```powershell
cd frontend; npm run build; cd ..
firebase deploy --only hosting:kizuna-6756a,firestore:rules,firestore:indexes
```

## Testing & Verification

```powershell
# Backend unit & integration tests
cd backend; .\gradlew.bat test

# Frontend TypeScript check, offline/placement tests & production build
cd frontend; npx tsc --noEmit; npm test; npm run build

# Web End-to-End tests (Playwright)
cd frontend; npx playwright test

# Android End-to-End flows (Maestro on connected device/emulator)
maestro test mobile-e2e/
```

## Project Documentation Index

1. **Overview & Setup:** [README.md](README.md), [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)
2. **Product Documentation:** [01_PRD_PRODUCT_REQUIREMENTS.md](docs/01_PRD_PRODUCT_REQUIREMENTS.md), [02_UX_UI_DESIGN_SYSTEM.md](docs/02_UX_UI_DESIGN_SYSTEM.md)
3. **Architecture Documentation:** [03_DATABASE_ARCHITECTURE_AND_ERD.md](docs/03_DATABASE_ARCHITECTURE_AND_ERD.md), [04_SYSTEM_ARCHITECTURE_AND_API_SPECS.md](docs/04_SYSTEM_ARCHITECTURE_AND_API_SPECS.md), [ADR-0001](docs/adr/0001-hybrid-architecture-and-ai-guardrails.md)
4. **API Documentation:** [openapi.yaml](docs/api/openapi.yaml)
5. **User Documentation:** [USER_GUIDE.md](docs/USER_GUIDE.md)
6. **Knowledge Transfer:** [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), [06_PROJECT_DEVELOPMENT_TRACKER.md](docs/06_PROJECT_DEVELOPMENT_TRACKER.md), [07_AI_UPGRADE_AND_CONTEST_ROADMAP.md](docs/07_AI_UPGRADE_AND_CONTEST_ROADMAP.md)
7. **Verification & Capstone Reports:** [REPORT_3_AI_OFFLINE_SYNC_TEST.md](docs/Báo%20cáo/REPORT_3_AI_OFFLINE_SYNC_TEST.md), [REPORT_4_FINAL_CAPSTONE_REPORT.md](docs/Báo%20cáo/REPORT_4_FINAL_CAPSTONE_REPORT.md)

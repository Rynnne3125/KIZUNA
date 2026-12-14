# Contributing to KIZUNA

Thank you for contributing to KIZUNA. Follow these engineering standards so human developers and AI coding agents stay aligned.

## 1. Local Development Setup

### Prerequisites
- **Java 21 (LTS)** and Gradle Wrapper (`backend/gradlew.bat` or `./gradlew`)
- **Node.js 20+** and npm
- **Docker Desktop** (optional, for containerized full-stack runs)
- **Android Studio / SDK** (only needed when building Capacitor Android APKs)

### Environment Variables
1. Copy `frontend/.env.example` to `frontend/.env` and fill in your Firebase Web SDK keys.
2. For backend AI features, export `GEMINI_API_KEY` in your shell or `.env` used by Docker Compose.
3. For backend Firestore persistence, place your Firebase Admin service account JSON at `backend/src/main/resources/firebase-service-account.json` (gitignored). Without it, the backend runs cleanly using in-memory repositories for local development and tests.
4. Never commit `.env`, `.pem`, `.key`, `firebase-service-account.json`, or `google-services.json`.

## 2. Branching & Pull Requests
- Base branch for active work: `develop` (releases merge into `main`).
- Use focused feature/fix branches (e.g., `feat/kanji-quiz-e2e`, `fix/srs-timezone`).
- Complete the checklist in `.github/pull_request_template.md` and read `AGENTS.md` before opening a PR.

## 3. Verification Commands (Required Before PR)
Run from the repository root:

```powershell
# Backend unit & integration tests (30+ JUnit 5 tests)
cd backend; .\gradlew.bat test

# Frontend TypeScript check, unit tests, and production build
cd frontend; npx tsc --noEmit; npm test; npm run build

# Web E2E tests (Playwright)
cd frontend; npx playwright test
```

## 4. Coding & Documentation Standards
- **Backend:** Keep controllers thin; validate request DTOs with Jakarta Bean Validation; wrap responses in `ApiResponse<T>`; add Javadoc on public service and controller methods.
- **Frontend:** Follow design tokens in `docs/02_UX_UI_DESIGN_SYSTEM.md` and `frontend/src/index.css`; keep new components focused (<500 lines); add TSDoc comments to exported services and hooks.
- **Documentation:** Update `docs/04_SYSTEM_ARCHITECTURE_AND_API_SPECS.md`, `docs/api/openapi.yaml`, `README.md`, and `CHANGELOG.md` when changing APIs or user workflows.

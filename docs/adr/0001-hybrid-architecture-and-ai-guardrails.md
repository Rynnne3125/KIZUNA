# ADR 0001: Hybrid Backend + Firestore Architecture and AI Guardrails

- **Status:** Accepted
- **Date:** 2026-11-23 (documented 2026-12-14)

## Context
KIZUNA runs across Web (React/Vite on Firebase Hosting or Nginx), Android (Capacitor 6.2), and a Desktop Admin Portal. Learners need fast offline-resilient study access even when backend connectivity is interrupted, while AI calls to Google Gemini must stay bounded in cost, concurrency, and pedagogical scope.

## Decision
1. **Spring Boot API + Firestore Hybrid Fallback:**
   - The Spring Boot 3.4 backend (`backend/`) is the authoritative layer for JWT RBAC, Gemini proxy calls, AI telemetry, and admin governance (`/api/v1/admin/**`).
   - When the backend or Firebase Admin credentials are unavailable (such as standalone static hosting or offline mobile sessions), the frontend (`adminApiClient`, `placementService`, `aiSenseiService`) falls back gracefully to Firestore with IndexedDB/localStorage queuing and deterministic local evaluation.
2. **Three-Layer AI Guardrails:**
   - **Curated Knowledge Base:** Curriculum data (`docs/KIZUNA_NEJ_SEED_DATA.json`) is deterministic and human-curated.
   - **Whitelist Validation:** Both placement recommendations (`milestoneId`) and AI Sensei evaluations are constrained to the candidate list or milestone vocabulary/grammar whitelist.
   - **Operational Limits:** Backend enforces daily quota (`dailyLimit = 100` default), concurrency semaphore (`maxConcurrency = 2`), and 5-second request timeout with automatic deterministic fallback.

## Consequences
- **Positive:** Learners never hit dead-ends during network drops or Gemini `429`/timeout events, and Gemini API keys never ship in the client bundle.
- **Trade-offs:** Maintaining dual paths (Spring Boot in-memory + Firestore sync) requires strict parity in `firestore.rules`, schema updates, and E2E verification across both connected and fallback modes.

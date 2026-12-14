---
name: code-review
description: Audit KIZUNA pull requests and local diffs for security, RBAC, AI guardrails, TypeScript safety, and test integrity.
---

# KIZUNA Code Review Skill

Run this checklist before approving or merging any change.

## 1. Security & Secrets
- Confirm no `.pem`, `.key`, `.env`, `firebase-service-account.json`, or hardcoded API keys/JWT secrets are added.
- Verify `SecurityConfig.java` preserves `ROLE_ADMIN` on `/api/v1/admin/**`, `ROLE_USER` on `/api/v1/user/**`, and explicit CORS origins (never wildcard `*` with credentials in production).
- Verify `firestore.rules` matches any new collection read/write introduced on the frontend.

## 2. AI Guardrails & Offline Sync
- Confirm Gemini endpoints enforce daily quota (`dailyLimit`), concurrency limits (`Semaphore`), timeout (`<= 5s` or configured), and deterministic fallback.
- Confirm AI responses (e.g. `milestoneId`, `confidence`) are validated against server-known whitelists/candidates.
- Confirm frontend offline queues (IndexedDB / LocalStorage) handle conflicts and retry idempotently.

## 3. Code Quality & Maintainability
- Flag new duplicate logic, silent `catch {}` blocks hiding real errors, or components exceeding ~600 lines without clear subcomponents.
- Verify `frontend/tsconfig.json` compiles cleanly (`npx tsc --noEmit`) and no new `any` types are introduced without justification.

## 4. Verification Gate
- Backend: `.\gradlew.bat test` passes 100% with no skipped or weakened assertions.
- Frontend: `npm test` and `npm run build` pass; Playwright E2E covers modified user/admin flows.

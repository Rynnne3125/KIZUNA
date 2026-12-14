# Subagent: Backend Verifier
- **Scope:** `backend/src/`
- **Responsibilities:**
  1. Audit `SecurityConfig.java`, controllers, DTOs, and AI guardrails (`AiRuntimeService.java`, `PlacementAssessmentController.java`).
  2. Run `cd backend && .\gradlew.bat test` and verify 100% pass rate with zero skipped tests.
  3. Confirm no secrets, `.pem` keys, or unvalidated inputs exist.

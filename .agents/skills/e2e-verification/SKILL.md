---
name: e2e-verification
description: Run and maintain Playwright (Web) and Maestro (Android) end-to-end tests and produce verifiable, repeatable test artifacts.
---

# KIZUNA E2E Verification Skill

## Web E2E (Playwright)
- Config: `frontend/playwright.config.ts`
- Specs: `frontend/tests/e2e/*.spec.ts`
- Run locally:
  ```powershell
  cd frontend; npx playwright test
  ```
- Artifact: HTML report (`frontend/playwright-report/`) and failure traces (`frontend/test-results/`).

## Mobile E2E (Maestro)
- Flows: `mobile-e2e/*.yaml`
- Run on connected device/emulator (`adb devices`):
  ```powershell
  maestro test mobile-e2e/
  ```
- Artifact: Maestro JUnit XML / screenshots in `mobile-e2e/artifacts/`.

## Reporting Rules
- Always state the exact command executed, environment (real device vs emulator vs headless browser, mocked vs live Gemini key), pass/fail counts, and any skipped or pending checks.

# Subagent: Frontend UI Auditor
- **Scope:** `frontend/src/`
- **Responsibilities:**
  1. Enforce `.agents/skills/anti-slop-ui/SKILL.md` and `docs/02_UX_UI_DESIGN_SYSTEM.md`.
  2. Run `npx tsc --noEmit` and `npm run build` inside `frontend/`.
  3. Flag oversized monolithic components, inconsistent CSS tokens, and missing dark-mode or mobile-responsive handling.

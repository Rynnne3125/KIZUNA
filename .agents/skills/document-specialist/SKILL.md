---
name: document-specialist
description: Write and maintain KIZUNA project documentation in a natural, human-written engineering style grounded in codebase facts.
---

# KIZUNA Document Specialist Skill

## Principles
1. **Ground Truth First:** Verify every file path, dependency version, endpoint path, model name, and test count directly against the codebase before writing. Never extrapolate pending metrics as completed results.
2. **Human Writing Style:** Write clear, direct prose. Avoid decorative emoji bullets, ASCII art boxes where a concise table or Mermaid diagram is clearer, and marketing superlatives.
3. **Maintain All 7 Documentation Categories:**
   - `README.md` (Project overview, architecture summary, quick start, testing)
   - Architecture Documentation (`docs/03_DATABASE_ARCHITECTURE_AND_ERD.md`, `docs/04_SYSTEM_ARCHITECTURE_AND_API_SPECS.md`)
   - Product Documentation (`docs/01_PRD_PRODUCT_REQUIREMENTS.md`, `docs/02_UX_UI_DESIGN_SYSTEM.md`)
   - API Documentation (`docs/04_SYSTEM_ARCHITECTURE_AND_API_SPECS.md`, `docs/api/openapi.yaml`)
   - Code Documentation (Javadoc on public backend services/controllers; TSDoc/JSDoc on frontend services, hooks, and types)
   - User Documentation (`docs/USER_GUIDE.md` for learners and admins)
   - Knowledge Transfer (`CONTRIBUTING.md`, `CHANGELOG.md`, `docs/adr/`, `DEPLOYMENT_GUIDE.md`)

---
name: anti-slop-ui
description: Keep KIZUNA frontend components faithful to the Wa-Modern design tokens, responsive layouts, and clean component architecture without generic AI UI slop.
---

# KIZUNA Anti-Slop UI Skill

## Design Rules
1. **Single Source of Tokens:** Match `docs/02_UX_UI_DESIGN_SYSTEM.md` and `frontend/src/index.css` (`#059669` Matcha Primary, `#F8FAFC` / `#020617` surfaces, `Noto Sans JP` for Japanese script, `Inter` for UI/numbers). Avoid ad-hoc inline `style={{}}` when Tailwind utility classes or CSS variables apply.
2. **Dual-Space Ergonomics:**
   - Learner screens (`frontend/src/user/`): Mobile-first thumb-zone ergonomics, clear Japanese/furigana readability, dark-mode parity.
   - Admin portal (`frontend/src/admin/`): Desktop-first Bento grid with responsive mobile drawer collapse.
3. **Anti-Slop Guardrails:**
   - No gratuitous rainbow gradients, decorative pulsing badges on static metrics, or placeholder Lorem/dummy metrics shown as live data.
   - Every interactive control must have a real handler, loading/disabled state, and accessible label.
   - Keep page files focused; extract drawers, modals, and data tables into dedicated components (<500 lines per file).

# KIZUNA User Guide

This guide explains how learners and administrators use KIZUNA on Web, PWA, and Android.

## 1. For Learners (`ROLE_USER`)

### Signing In & Onboarding
1. Open the web app or Android application (`KIZUNA`). An active internet connection is required for initial sign-in.
2. Sign in with email/password or Google Sign-In, or register a new account via email OTP verification.
3. Open **Làm bài test xếp lớp** on the dashboard or **Bắt đầu xếp lớp** in Roadmap. You can also retake the assessment from either page:
   - Complete the short orientation survey (study background, goal, weekly hours).
   - Answer the adaptive diagnostic quiz (N5 up to N1). Scoring at least 75% on a tier unlocks the next tier's questions.
   - Gemini checks each selection against the answer key. KIZUNA verifies the grades and unlocks every passed level. Gemini recommends a lesson from the last playable stage of the highest passed level. If you have yet to pass N5, your N5 score determines the starting stage. **Xem lộ trình học tập** opens the recommended lesson. If Gemini is unavailable or returns inconsistent grades, local scoring opens the last accessible stage.

### Following the Learning Roadmap
- Open the **Roadmap** tab to browse stages from JLPT N5 to N3.
- Select an unlocked milestone to view its communication context, Can-do goal, and required quests:
  1. **Flashcard / Core Vocabulary & Kanji:** Review terms, readings, Sino-Vietnamese meanings, and example sentences.
  2. **Gatekeeper Quiz:** Verify recall before advancing. Missed vocabulary items are queued automatically for spaced repetition (SM-2).
  3. **Grammar Deep-Dive:** Study the target sentence patterns, usage traps, and examples.
  4. **Mastery Practice & AI Sensei:** Complete synthesis exercises or write a Japanese sentence evaluated against the milestone's whitelist.
- If you believe **AI Sensei** scored a valid Japanese sentence unfairly, click **Gửi khiếu nại** (Submit Appeal) directly below the feedback card and state your reason. An administrator will review it and award bonus Active Points if approved.

### Vocabulary, Grammar, Kanji, Library & JLPT Exams
- Use **Vocab**, **Grammar**, and **Kanji** tabs for targeted lookup, audio pronunciation, and flashcard/stroke review.
- Use **Library** and **Exam** to practice JLPT N5–N1 mock tests.
- Check **Profile** to track your daily streak, total XP, Active Points, and leaderboard standing.

### Offline Behavior
- While offline, cached roadmap catalogs and placement results stay saved locally on your device (`IndexedDB` / `localStorage`) and automatically sync once connectivity is restored.
- Note: Full offline blocking triggers `NoInternet404Page` when the app detects zero network connectivity on initial navigation; reconnect and tap **Kiểm tra lại** to resume.

---

## 2. For Administrators (`ROLE_ADMIN`)

### Accessing the Admin Portal
- Sign in with an `ROLE_ADMIN` account (or navigate to `/admin`). Non-admin users attempting to visit `/admin` are blocked with `403 Forbidden`.
- The header badge indicates whether the portal is connected directly to the **Spring Boot Backend** (`CONNECTED`) or operating in **Firestore Fallback** mode.

### Core Admin Workflows
1. **Curriculum Management:** Create, edit, toggle visibility (`isActive`), or rebalance XP/Active Points for stages, milestones, quests, vocabulary, kanji, grammar, and JLPT exams. Use **Bulk CSV Import/Export** or **Backup / Restore Seed** to manage large updates.
2. **User Inspector & Anti-Cheat:** Open any learner's drawer (`UserInspectorDrawer`) to inspect completed milestones, SM-2 queue size, frequent mistakes, adjust Active Points, reset fraudulent streaks, change roles, or ban accounts. Use the **Anti-Cheat Anomaly Scanner** to flag suspicious point/streak spikes automatically.
3. **AI Governance:**
   - Monitor daily Gemini quota usage, latency, confidence distribution, and `429` errors in the **AI Placement Monitor**.
   - Adjust the active Gemini model, `dailyLimit`, timeout, and AI Sensei system prompt in runtime config.
   - Test prompts safely in the **AI Sandbox**.
   - Review learner appeals in the **Audit Queue**: approve (with bonus Active Points) or reject with an admin note.
4. **System Operations:** Toggle **Maintenance Mode** with a custom message for learners and audit all admin actions in **Activity Logs**.

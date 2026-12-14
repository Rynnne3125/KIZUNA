export const QUEST_RUNNER_STYLES = `
  @media (max-width: 640px) {
    .roadmap-runner-header {
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 12px !important;
    }
    .roadmap-runner-actions {
      width: 100% !important;
      justify-content: space-between !important;
    }
    .roadmap-flashcard-box {
      padding: 28px 16px !important;
      min-height: 240px !important;
    }
    .roadmap-flashcard-term {
      font-size: clamp(22px, 7vw, 34px) !important;
    }
  }

  /* Dark Mode Support cho toàn bộ Nhiệm vụ Lộ Trình */
  .dark .roadmap-quest-runner-root {
    color: #f8fafc !important;
  }
  .dark .roadmap-btn-back {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #e2e8f0 !important;
  }
  .dark .roadmap-btn-back:hover {
    background-color: #334155 !important;
  }
  .dark .roadmap-runner-actions span {
    color: #f8fafc !important;
  }
  .dark .roadmap-quest-badge {
    background-color: rgba(6, 78, 59, 0.7) !important;
    color: #6ee7b7 !important;
    border-color: #047857 !important;
  }
  .dark .roadmap-btn-fullscreen {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #cbd5e1 !important;
  }
  .dark .roadmap-runner-card {
    background-color: #0f172a !important;
    border-color: #1e293b !important;
    color: #f8fafc !important;
  }
  .dark .roadmap-runner-title {
    color: #f8fafc !important;
  }
  .dark .roadmap-runner-muted {
    color: #94a3b8 !important;
  }
  .dark .roadmap-success-box {
    background-color: #0f172a !important;
    border-color: #059669 !important;
    box-shadow: 0 10px 25px -5px rgba(5, 150, 105, 0.25) !important;
  }
  .dark .roadmap-success-title {
    color: #34d399 !important;
  }
  .dark .roadmap-success-desc {
    color: #94a3b8 !important;
  }

  /* Quest 1 Flashcard Dark Mode */
  .dark .roadmap-flashcard-box {
    background-color: #0f172a !important;
    border-color: #334155 !important;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4) !important;
  }
  .dark .roadmap-flashcard-box.is-flipped {
    border-color: #e11d48 !important;
    background-color: #0b1120 !important;
  }
  .dark .roadmap-flashcard-term {
    color: #ffffff !important;
  }
  .dark .roadmap-flashcard-reading {
    color: #34d399 !important;
  }
  .dark .roadmap-flashcard-meaning {
    color: #fb7185 !important;
  }
  .dark .roadmap-flashcard-sino {
    color: #94a3b8 !important;
  }
  .dark .roadmap-flashcard-pos {
    background-color: #1e293b !important;
    color: #cbd5e1 !important;
    border-color: #334155 !important;
  }
  .dark .roadmap-flashcard-sound-btn {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #e2e8f0 !important;
  }
  .dark .roadmap-flashcard-fuda-front {
    background-color: rgba(153, 27, 27, 0.4) !important;
    color: #fca5a5 !important;
    border-color: #991b1b !important;
  }
  .dark .roadmap-flashcard-fuda-back {
    background-color: rgba(30, 58, 138, 0.4) !important;
    color: #93c5fd !important;
    border-color: #1e40af !important;
  }
  .dark .roadmap-flashcard-example-box {
    background: rgba(15, 23, 42, 0.95) !important;
    border-color: #334155 !important;
    border-left-color: #f43f5e !important;
  }
  .dark .roadmap-flashcard-example-jp {
    color: #f8fafc !important;
  }
  .dark .roadmap-flashcard-example-vi {
    color: #94a3b8 !important;
  }
  .dark .roadmap-shuffle-btn-inactive {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #cbd5e1 !important;
  }

  /* Quest 2 Gatekeeper Dark Mode */
  .dark .roadmap-gatekeeper-wordbox {
    background-color: #020617 !important;
    border-color: #1e293b !important;
  }
  .dark .roadmap-gatekeeper-word {
    color: #ffffff !important;
  }
  .dark .roadmap-gatekeeper-reading {
    color: #94a3b8 !important;
  }
  .dark .roadmap-gatekeeper-option {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #e2e8f0 !important;
  }
  .dark .roadmap-gatekeeper-option:hover {
    background-color: #334155 !important;
  }
  .dark .roadmap-gatekeeper-option.is-correct {
    background-color: rgba(6, 78, 59, 0.7) !important;
    border-color: #10b981 !important;
    color: #6ee7b7 !important;
  }
  .dark .roadmap-gatekeeper-option.is-wrong {
    background-color: rgba(136, 19, 55, 0.7) !important;
    border-color: #f43f5e !important;
    color: #fda4af !important;
  }
  .dark .roadmap-btn-next {
    background-color: #059669 !important;
    color: #ffffff !important;
  }
  .dark .roadmap-btn-next:hover {
    background-color: #047857 !important;
  }

  /* Quest 3 Drag & Drop Scramble Dark Mode */
  .dark .roadmap-scramble-target {
    background-color: rgba(6, 78, 59, 0.3) !important;
    border-color: #047857 !important;
  }
  .dark .roadmap-scramble-target-title {
    color: #34d399 !important;
  }
  .dark .roadmap-scramble-target-text {
    color: #f8fafc !important;
  }
  .dark .roadmap-scramble-tray {
    background-color: #020617 !important;
    border-color: #475569 !important;
  }
  .dark .roadmap-scramble-tray-token {
    background-color: #1e293b !important;
    border-color: #10b981 !important;
    color: #f8fafc !important;
  }
  .dark .roadmap-scramble-pool {
    background-color: #020617 !important;
  }
  .dark .roadmap-scramble-pool-token {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #f8fafc !important;
  }
  .dark .roadmap-scramble-pool-token:hover {
    background-color: #334155 !important;
  }
  .dark .roadmap-scramble-feedback-pass {
    background-color: rgba(6, 78, 59, 0.6) !important;
    color: #6ee7b7 !important;
    border: 1px solid #047857 !important;
  }
  .dark .roadmap-scramble-feedback-fail {
    background-color: rgba(136, 19, 55, 0.6) !important;
    color: #fda4af !important;
    border: 1px solid #9f1239 !important;
  }

  /* Quest 4 AI Sensei Roleplay Dark Mode */
  .dark .roadmap-sensei-avatar {
    background-color: rgba(3, 105, 161, 0.4) !important;
    border-color: #0284c7 !important;
    color: #38bdf8 !important;
  }
  .dark .roadmap-sensei-bubble {
    background-color: #1e293b !important;
    border-color: #0369a1 !important;
  }
  .dark .roadmap-sensei-speech {
    color: #f8fafc !important;
  }
  .dark .roadmap-sensei-name {
    color: #38bdf8 !important;
  }
  .dark .roadmap-sensei-vi {
    color: #7dd3fc !important;
    border-top-color: #334155 !important;
  }
  .dark .roadmap-learner-box {
    background-color: #020617 !important;
    border-color: #1e293b !important;
  }
  .dark .roadmap-learner-title {
    color: #34d399 !important;
  }
  .dark .roadmap-learner-prompt {
    color: #f8fafc !important;
  }
  .dark .roadmap-learner-textarea {
    background-color: #0f172a !important;
    border-color: #334155 !important;
    color: #f8fafc !important;
  }
  .dark .roadmap-sample-answer {
    background-color: #0f172a !important;
    border-color: #334155 !important;
    color: #e2e8f0 !important;
  }
  .dark .roadmap-btn-send {
    background-color: #059669 !important;
    color: #ffffff !important;
  }
  .dark .roadmap-btn-send:hover {
    background-color: #047857 !important;
  }
  .dark .roadmap-sensei-result-pass {
    background-color: rgba(6, 78, 59, 0.35) !important;
    border-color: #059669 !important;
    color: #d1fae5 !important;
  }
  .dark .roadmap-sensei-result-warn {
    background-color: rgba(120, 53, 15, 0.35) !important;
    border-color: #d97706 !important;
    color: #fef3c7 !important;
  }
  .dark .roadmap-sensei-particles {
    background-color: rgba(127, 29, 29, 0.45) !important;
    border-color: #be123c !important;
    color: #fecdd3 !important;
  }
  .dark .roadmap-sensei-suggestion {
    background-color: #0f172a !important;
    border-color: #334155 !important;
    color: #f8fafc !important;
  }
  .dark .roadmap-sensei-appeal-form {
    background-color: #0f172a !important;
    border-color: #b45309 !important;
    color: #f8fafc !important;
  }
  .dark .roadmap-sensei-appeal-form textarea {
    background-color: #020617 !important;
    border-color: #334155 !important;
    color: #f8fafc !important;
  }
  .dark .roadmap-sensei-appeal-submitted {
    background-color: rgba(30, 58, 138, 0.4) !important;
    border-color: #2563eb !important;
    color: #bfdbfe !important;
  }
  .dark .roadmap-result-panel {
    background-color: #0f172a !important;
    border-color: #1e293b !important;
    color: #f8fafc !important;
  }
`;

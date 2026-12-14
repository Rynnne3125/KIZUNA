export const GRAMMAR_PAGE_STYLES = `
  @keyframes sakuraFall {
    0% {
      top: -8%;
      transform: translateX(0) rotate(0deg);
      opacity: 0;
    }
    15% {
      opacity: 0.8;
    }
    50% {
      transform: translateX(22px) rotate(180deg);
    }
    85% {
      opacity: 0.8;
    }
    100% {
      top: 108%;
      transform: translateX(-15px) rotate(360deg);
      opacity: 0;
    }
  }

  @keyframes autoCountdown5s {
    from {
      width: 100%;
    }
    to {
      width: 0%;
    }
  }

  @keyframes cardSlideInNext {
    0% {
      opacity: 0;
      transform: translateX(36px) scale(0.985);
    }
    100% {
      opacity: 1;
      transform: translateX(0) scale(1);
    }
  }

  @keyframes cardSlideInPrev {
    0% {
      opacity: 0;
      transform: translateX(-36px) scale(0.985);
    }
    100% {
      opacity: 1;
      transform: translateX(0) scale(1);
    }
  }

  @keyframes resultSlideUp {
    0% {
      opacity: 0;
      transform: translateY(14px);
    }
    100% {
      opacity: 1;
      transform: translateY(0);
    }
  }

  /* TỐI ƯU GIAO DIỆN & CỠ CHỮ TRÊN THIẾT BỊ DI ĐỘNG (APP ANDROID / MOBILE) */
  @media (max-width: 900px) {
    .grammar-unit-header-card {
      padding: 12px 14px !important;
    }
    .grammar-mode-tabs {
      width: 100% !important;
      display: flex !important;
      flex-wrap: wrap !important;
      gap: 6px !important;
    }
    .grammar-mode-tabs button {
      flex: 1 1 auto !important;
      min-width: 90px !important;
      text-align: center !important;
      justify-content: center !important;
      padding: 7px 10px !important;
      font-size: 12px !important;
    }
  }
  @media (max-width: 640px) {
    .grammar-header-title {
      font-size: 18px !important;
    }
    .grammar-header-sub {
      font-size: 13px !important;
    }
    .grammar-level-btn {
      padding: 4px 8px !important;
    }
    .grammar-level-btn .lvl-text {
      font-size: 11px !important;
    }
    .grammar-level-btn .lvl-kanji {
      font-size: 8px !important;
    }
    .grammar-book-card {
      padding: 16px !important;
    }
    .grammar-unit-grid {
      grid-template-columns: 1fr !important;
      gap: 10px !important;
    }
    .grammar-unit-card {
      padding: 12px 14px !important;
    }
    .grammar-card-header {
      padding: 12px 14px !important;
    }
    .grammar-card-body {
      padding: 12px 14px !important;
      gap: 12px !important;
    }
    .grammar-pattern-text {
      font-size: 15px !important;
    }
    .grammar-title-vi {
      font-size: 12.5px !important;
    }
    .grammar-structure-box {
      font-size: 13px !important;
      padding: 8px 10px !important;
      overflow-x: auto !important;
      word-break: break-word !important;
    }
    .grammar-explanation-box {
      font-size: 12.5px !important;
      padding: 10px 12px !important;
      line-height: 1.5 !important;
    }
    .grammar-mistake-box {
      font-size: 12px !important;
      padding: 10px 12px !important;
    }
    .grammar-example-jp {
      font-size: 13px !important;
    }
    .grammar-example-vi {
      font-size: 11.5px !important;
    }
    .grammar-flashcard-container {
      min-height: 290px !important;
    }
    .grammar-flashcard-front {
      padding: 24px 16px !important;
    }
    .grammar-flashcard-front .pattern-big {
      font-size: 23px !important;
      margin-bottom: 8px !important;
    }
    .grammar-flashcard-back {
      padding: 18px 14px !important;
    }
    .grammar-quiz-example {
      font-size: 15px !important;
      padding: 12px 10px !important;
    }
    .grammar-quiz-option {
      padding: 10px 12px !important;
      font-size: 12.5px !important;
    }
  }
`;

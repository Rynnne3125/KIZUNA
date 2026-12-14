export const VOCAB_PAGE_CSS = `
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

  @keyframes kanjiSpin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  @keyframes autoCountdown3s {
    from { width: 100%; }
    to { width: 0%; }
  }

  /* Responsive Media Queries */
  @media (max-width: 900px) {
    .vocab-unit-header-card {
      padding: 12px 14px !important;
    }
    .vocab-mode-tabs {
      width: 100% !important;
      display: flex !important;
      flex-wrap: wrap !important;
      gap: 6px !important;
    }
    .vocab-mode-tabs button {
      flex: 1 1 calc(50% - 6px) !important;
      min-width: 120px !important;
      text-align: center !important;
      justify-content: center !important;
      padding: 7px 8px !important;
      font-size: 12px !important;
    }
  }
  @media (max-width: 768px) {
    .vocab-desktop-table {
      display: none !important;
    }
    .vocab-mobile-cards {
      display: flex !important;
      flex-direction: column;
      gap: 12px;
    }
    .vocab-quiz-options-grid {
      grid-template-columns: 1fr !important;
    }
  }
  @media (min-width: 769px) {
    .vocab-desktop-table {
      display: block !important;
    }
    .vocab-mobile-cards {
      display: none !important;
    }
    .vocab-quiz-options-grid {
      grid-template-columns: repeat(2, 1fr) !important;
    }
  }
`;

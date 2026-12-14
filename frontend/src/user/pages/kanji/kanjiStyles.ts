export const KANJI_PAGE_CSS = `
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

  @keyframes drawKvgStroke {
    0% {
      stroke-dashoffset: 100;
    }
    100% {
      stroke-dashoffset: 0;
    }
  }

  @keyframes kanjiSpin {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }

  /* Responsive Breakpoints cho Android & Mobile */
  @media (max-width: 860px) {
    .kanji-layout-grid {
      grid-template-columns: 1fr !important;
    }
    .kanji-grid-items {
      grid-template-columns: repeat(auto-fill, minmax(68px, 1fr)) !important;
      gap: 6px !important;
    }
    .kanji-header-bar {
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 12px !important;
    }
    .kanji-level-fuda {
      width: 100% !important;
      overflow-x: auto !important;
      scrollbar-width: none !important;
    }
    .kanji-level-fuda button {
      flex: 1 0 auto !important;
      min-width: 60px !important;
      padding: 6px 10px !important;
    }
    .kanji-status-bar {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 12px !important;
    }
    .kanji-mode-tabs {
      width: 100% !important;
      display: flex !important;
      flex-wrap: wrap !important;
    }
    .kanji-mode-tabs button {
      flex: 1 1 auto !important;
      text-align: center !important;
      justify-content: center !important;
    }
    .kanji-pagination-bar {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 12px !important;
    }
    .kanji-search-box {
      width: 100% !important;
      max-width: 100% !important;
    }
    .kanji-page-buttons {
      justify-content: center !important;
      flex-wrap: wrap !important;
    }
    .kanji-detail-panel {
      padding: 16px !important;
    }
  }

  @media (max-width: 480px) {
    .kanji-grid-items {
      grid-template-columns: repeat(4, 1fr) !important;
      gap: 6px !important;
    }
  }
`;

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kizunaService } from '../../services/kizunaService';
import { soundService } from '../../services/soundService';
import { KanjiItem } from '../../types/kizuna';
import { JlptLevelKey, PAGE_SIZE, StudyMode } from './kanjiConstants';
import { useKanjiFlip } from './useKanjiFlip';
import { useKanjiQuiz } from './useKanjiQuiz';

export const useKanjiStudy = () => {
  // Navigation State theo cấp độ JLPT trực tiếp (N5 -> N1)
  const [selectedLevel, setSelectedLevel] = useState<JlptLevelKey>('N5');
  const [levelKanjiList, setLevelKanjiList] = useState<KanjiItem[]>([]);
  const [loadingLevel, setLoadingLevel] = useState<boolean>(true);

  // Pagination State: 40 từ một trang
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedKanji, setSelectedKanji] = useState<KanjiItem | null>(null);

  // Study Mode State: 0 · Danh sách, 1 · Ôn tập (Flashcard), 2 · Luyện ghi nhớ (Quiz)
  const [currentMode, setCurrentMode] = useState<StudyMode>('list');
  const [studyScope, setStudyScope] = useState<'page' | 'all'>('page');

  // Hướng lướt khi chuyển thẻ: 'next' (lướt sang trái) hoặc 'prev' (lướt sang phải)
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next');

  // Sắp xếp ngẫu nhiên hoặc theo thứ tự
  const [isShuffle, setIsShuffle] = useState(false);
  // Chế độ toàn màn hình cho thẻ học
  const [isFullscreen, setIsFullscreen] = useState(false);
  const studyContainerRef = useRef<HTMLDivElement>(null);

  // Tải danh sách chữ Hán trực tiếp theo cấp độ JLPT
  useEffect(() => {
    async function loadLevelKanji() {
      setLoadingLevel(true);
      try {
        const items = await kizunaService.getKanjiByLevel(selectedLevel);
        setLevelKanjiList(items);
        setCurrentPage(1);
        if (items.length > 0) {
          setSelectedKanji(items[0]);
        }
      } finally {
        setLoadingLevel(false);
      }
    }

    loadLevelKanji();
  }, [selectedLevel]);

  // Bộ lọc tìm kiếm
  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return levelKanjiList;
    const q = searchTerm.toLowerCase();
    return levelKanjiList.filter(item =>
      item.kanji.toLowerCase().includes(q) ||
      item.sinoVietnamese.toLowerCase().includes(q) ||
      item.vietnameseMeaning.toLowerCase().includes(q) ||
      (item.onyomi && item.onyomi.toLowerCase().includes(q)) ||
      (item.kunyomi && item.kunyomi.toLowerCase().includes(q))
    );
  }, [levelKanjiList, searchTerm]);

  // Phân trang: 40 từ / trang
  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const activePage = Math.min(currentPage, totalPages);

  const currentPageItems = useMemo(() => {
    const start = (activePage - 1) * PAGE_SIZE;
    return filteredList.slice(start, start + PAGE_SIZE);
  }, [filteredList, activePage]);

  // Khi danh sách trang thay đổi, tự động chọn chữ Hán đầu tiên của trang nếu chưa có hoặc ngoài phạm vi
  useEffect(() => {
    if (currentPageItems.length > 0) {
      const exists = currentPageItems.some(item => item.id === selectedKanji?.id);
      if (!exists) {
        setSelectedKanji(currentPageItems[0]);
      }
    }
  }, [currentPageItems, selectedKanji]);

  // Thiết lập danh sách học cho Chế độ Ôn tập & Luyện ghi nhớ
  const activeStudyPool = useMemo(() => {
    return studyScope === 'page' ? currentPageItems : filteredList;
  }, [studyScope, currentPageItems, filteredList]);

  const flip = useKanjiFlip({
    activeStudyPool,
    isShuffle,
    selectedLevel,
    studyScope,
    activePage,
    setSlideDirection
  });

  const quiz = useKanjiQuiz({
    activeStudyPool,
    levelKanjiList,
    isShuffle,
    selectedLevel,
    studyScope,
    activePage,
    setSlideDirection
  });

  // Phát âm tiếng Nhật (Hỗ trợ chuẩn cả Web Desktop & Android APK qua soundService)
  const speakJapanese = useCallback((text: string) => {
    soundService.speakJapanese(text);
  }, []);

  // Tự động ngắt toàn bộ âm thanh khi người dùng rời khỏi trang Kanji
  useEffect(() => {
    return () => {
      soundService.stop();
    };
  }, []);

  const handleSelectLevel = useCallback((lvl: JlptLevelKey) => {
    setSelectedLevel(lvl);
    setCurrentMode('list');
    setSearchTerm('');
    setCurrentPage(1);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  }, []);

  const handlePageChange = useCallback((p: number) => {
    setCurrentPage(p);
    window.scrollTo({ top: 120, behavior: 'smooth' });
  }, []);

  const handleChangeFlipScope = useCallback((scope: 'page' | 'all') => {
    setStudyScope(scope);
    const pool = scope === 'page' ? currentPageItems : filteredList;
    flip.initFlipMode(pool);
  }, [currentPageItems, filteredList, flip]);

  const handleChangeQuizScope = useCallback((scope: 'page' | 'all') => {
    setStudyScope(scope);
    const pool = scope === 'page' ? currentPageItems : filteredList;
    quiz.initQuizMode(pool);
  }, [currentPageItems, filteredList, quiz]);

  // Đổi sắp xếp ngẫu nhiên hoặc tuần tự (hoặc ép chọn chế độ cụ thể)
  const handleSetShuffle = useCallback((targetShuffle?: boolean) => {
    const nextShuffle = targetShuffle !== undefined ? targetShuffle : !isShuffle;
    setIsShuffle(nextShuffle);

    if (currentMode === 'flip') {
      flip.applyShuffleToFlip(activeStudyPool, nextShuffle);
    } else if (currentMode === 'quiz') {
      quiz.applyShuffleToQuiz(activeStudyPool, nextShuffle);
    }
  }, [isShuffle, currentMode, activeStudyPool, flip, quiz]);

  const handleToggleShuffle = useCallback(() => {
    handleSetShuffle();
  }, [handleSetShuffle]);

  // Xáo trộn lại thẻ chữ Hán khi đang ở chế độ ngẫu nhiên
  const handleReshuffleCurrent = useCallback(() => {
    if (currentMode === 'flip') {
      flip.applyShuffleToFlip(activeStudyPool, true);
    } else if (currentMode === 'quiz') {
      quiz.applyShuffleToQuiz(activeStudyPool, true);
    }
  }, [currentMode, activeStudyPool, flip, quiz]);

  // Bật/tắt chế độ toàn màn hình
  const toggleFullscreen = useCallback(() => {
    if (!isFullscreen) {
      const elem = studyContainerRef.current || document.documentElement;
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      } else if ((elem as any).webkitRequestFullscreen) {
        (elem as any).webkitRequestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.fullscreenElement || (document as any).webkitFullscreenElement) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if ((document as any).webkitExitFullscreen) {
          (document as any).webkitExitFullscreen();
        }
      }
      setIsFullscreen(false);
    }
  }, [isFullscreen]);

  // Đồng bộ trạng thái toàn màn hình khi người dùng bấm phím ESC trình duyệt
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNativeFs = Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement);
      if (!isNativeFs && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, [isFullscreen]);

  const {
    flipFinished,
    flipStudyList,
    handleMarkFlipResult,
    handleFlipCard
  } = flip;

  const {
    quizQuestions,
    quizActiveIndex,
    quizAnswerChecked,
    quizFinished,
    handleSkipQuizCard,
    handleNextQuizQuestion,
    handleSelectQuizOption
  } = quiz;

  // Phím tắt bàn phím
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      if (isInput) return;

      if (e.key === 'Escape' && isFullscreen) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if ((e.key === 'f' || e.key === 'F') && !isInput && currentMode === 'flip') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if ((e.key === 's' || e.key === 'S') && !isInput && currentMode === 'flip') {
        e.preventDefault();
        handleToggleShuffle();
        return;
      }

      if (currentMode === 'flip' && !flipFinished && flipStudyList.length > 0) {
        if (e.key === 'Tab') {
          e.preventDefault();
          handleMarkFlipResult(false);
          return;
        }

        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleMarkFlipResult(true);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleMarkFlipResult(false);
        } else if (e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          handleFlipCard();
        }
      } else if (currentMode === 'quiz' && !quizFinished && quizQuestions.length > 0) {
        const currentQ = quizQuestions[quizActiveIndex];
        const numOptions = currentQ ? currentQ.options.length : 0;

        if (e.key === 'Tab') {
          e.preventDefault();
          if (!quizAnswerChecked) {
            handleSkipQuizCard();
          } else {
            handleNextQuizQuestion();
          }
          return;
        }

        if (quizAnswerChecked && e.key === 'Enter') {
          e.preventDefault();
          handleNextQuizQuestion();
          return;
        }

        if (!quizAnswerChecked) {
          if ((e.key === '1' || e.key.toLowerCase() === 'a') && numOptions >= 1) {
            e.preventDefault();
            handleSelectQuizOption(0);
          } else if ((e.key === '2' || e.key.toLowerCase() === 'b') && numOptions >= 2) {
            e.preventDefault();
            handleSelectQuizOption(1);
          } else if ((e.key === '3' || e.key.toLowerCase() === 'c') && numOptions >= 3) {
            e.preventDefault();
            handleSelectQuizOption(2);
          } else if ((e.key === '4' || e.key.toLowerCase() === 'd') && numOptions >= 4) {
            e.preventDefault();
            handleSelectQuizOption(3);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentMode,
    isFullscreen,
    flipFinished,
    flipStudyList.length,
    quizFinished,
    quizQuestions,
    quizActiveIndex,
    quizAnswerChecked,
    toggleFullscreen,
    handleToggleShuffle,
    handleMarkFlipResult,
    handleFlipCard,
    handleSkipQuizCard,
    handleNextQuizQuestion,
    handleSelectQuizOption
  ]);

  return {
    selectedLevel,
    levelKanjiList,
    loadingLevel,
    searchTerm,
    selectedKanji,
    setSelectedKanji,
    currentMode,
    setCurrentMode,
    studyScope,
    slideDirection,
    isShuffle,
    isFullscreen,
    studyContainerRef,
    filteredList,
    totalPages,
    activePage,
    currentPageItems,
    activeStudyPool,
    flip,
    quiz,
    speakJapanese,
    handleSelectLevel,
    handleSearchChange,
    handlePageChange,
    handleChangeFlipScope,
    handleChangeQuizScope,
    handleSetShuffle,
    handleReshuffleCurrent,
    toggleFullscreen
  };
};

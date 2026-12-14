import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { authService } from '../../services/authService';
import { kizunaService } from '../../services/kizunaService';
import { progressService } from '../../services/progressService';
import { soundService } from '../../services/soundService';
import { GrammarBook, GrammarCatalog, GrammarItem, GrammarUnit } from '../../types/kizuna';
import { JlptLevelKey, StudyMode, shuffleArray } from './grammarTypes';
import { useGrammarFlip } from './useGrammarFlip';
import { useGrammarQuiz } from './useGrammarQuiz';

export const useGrammarStudy = () => {
  // Navigation State
  const [catalog, setCatalog] = useState<GrammarCatalog | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<JlptLevelKey>('N5');
  const [selectedBook, setSelectedBook] = useState<GrammarBook | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<GrammarUnit | null>(null);

  // Unit Grammar Data
  const [unitGrammarList, setUnitGrammarList] = useState<GrammarItem[]>([]);
  const [loadingUnit, setLoadingUnit] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const currentUser = authService.getCurrentUser();
  const currentUserId = currentUser?.id;
  const [completedUnits, setCompletedUnits] = useState<string[]>(() => {
    return currentUserId ? progressService.getCompletedGrammarUnits(currentUserId) : [];
  });

  // Study Mode State
  const [currentMode, setCurrentMode] = useState<StudyMode>('list');
  // Hướng lướt khi chuyển thẻ: 'next' (lướt sang trái) hoặc 'prev' (lướt sang phải)
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next');

  // Thứ tự học: sắp xếp ngẫu nhiên hoặc theo thứ tự mặc định
  const [isShuffle, setIsShuffle] = useState(false);
  const isShuffleRef = useRef(isShuffle);
  useEffect(() => {
    isShuffleRef.current = isShuffle;
  }, [isShuffle]);

  // Chế độ toàn màn hình cho thẻ học
  const [isFullscreen, setIsFullscreen] = useState(false);
  const studyContainerRef = useRef<HTMLDivElement>(null);

  const handleUnitCompleted = useCallback((unitId: string) => {
    setCompletedUnits(prev => (prev.includes(unitId) ? prev : [...prev, unitId]));
  }, []);

  const flip = useGrammarFlip({
    unitGrammarList,
    isShuffle,
    selectedUnit,
    currentUserId,
    setSlideDirection,
    onUnitCompleted: handleUnitCompleted
  });

  const quiz = useGrammarQuiz({
    unitGrammarList,
    isShuffle,
    selectedUnit,
    currentUserId,
    setSlideDirection,
    onUnitCompleted: handleUnitCompleted
  });

  const { resetFlipSession, applyFlipListOrder, handleFlipCard, handleMarkFlipResult, flipStudyList, flipFinished } = flip;
  const { resetQuizSession, handleSelectQuizOption, handleSkipQuizCard, handleNextQuizQuestion, quizQuestions, quizActiveIndex, quizAnswerChecked, quizFinished } = quiz;

  // Tải catalog lúc mount
  useEffect(() => {
    kizunaService.getGrammarCatalog().then(cat => {
      if (cat) {
        setCatalog(cat);
      }
    });
  }, []);

  // Tải ngữ pháp khi chọn Unit
  useEffect(() => {
    if (!selectedUnit) {
      setUnitGrammarList([]);
      return;
    }

    const unitId = selectedUnit.unitId;
    async function loadUnitGrammar() {
      setLoadingUnit(true);
      try {
        const items = await kizunaService.getGrammarByUnit(unitId);
        setUnitGrammarList(items);

        const studyItems = isShuffleRef.current ? shuffleArray(items) : items;
        resetFlipSession(studyItems);
        resetQuizSession(studyItems);

        // Mở rộng mẫu câu đầu tiên trong chế độ xem danh sách
        if (items.length > 0) {
          setExpandedItemId(items[0].id);
        }
      } finally {
        setLoadingUnit(false);
      }
    }

    loadUnitGrammar();
  }, [selectedUnit, resetFlipSession, resetQuizSession]);

  // Phát âm tiếng Nhật (Hỗ trợ chuẩn cả Web & Android APK qua soundService)
  const speakJapanese = useCallback((text: string) => {
    soundService.speakJapanese(text);
  }, []);

  // Tự động ngắt toàn bộ âm thanh khi người dùng rời khỏi trang ngữ pháp
  useEffect(() => {
    return () => {
      soundService.stop();
    };
  }, []);

  const handleSelectLevel = (lvl: JlptLevelKey) => {
    setSelectedLevel(lvl);
    setSelectedBook(null);
    setSelectedUnit(null);
    setCurrentMode('list');
  };

  const handleSelectBook = (book: GrammarBook) => {
    setSelectedBook(book);
    setSelectedUnit(null);
    setCurrentMode('list');
  };

  const handleSelectUnit = (unit: GrammarUnit) => {
    setSelectedUnit(unit);
    setCurrentMode('list');
    setSearchTerm('');
  };

  const handleBackToBooks = () => {
    setSelectedBook(null);
    setSelectedUnit(null);
    setCurrentMode('list');
  };

  const handleBackToUnits = () => {
    setSelectedUnit(null);
    setCurrentMode('list');
  };

  // Chức năng chuyển đổi sắp xếp ngẫu nhiên hoặc theo thứ tự (hoặc ép chọn chế độ cụ thể)
  const handleSetShuffle = useCallback((targetShuffle?: boolean) => {
    const nextShuffle = targetShuffle !== undefined ? targetShuffle : !isShuffle;
    setIsShuffle(nextShuffle);

    if (currentMode === 'flip') {
      const nextList = nextShuffle ? shuffleArray(unitGrammarList) : [...unitGrammarList];
      applyFlipListOrder(nextList);
    } else if (currentMode === 'quiz') {
      const nextList = nextShuffle ? shuffleArray(unitGrammarList) : [...unitGrammarList];
      resetQuizSession(nextList);
    }
  }, [isShuffle, currentMode, unitGrammarList, applyFlipListOrder, resetQuizSession]);

  const handleToggleShuffle = useCallback(() => handleSetShuffle(), [handleSetShuffle]);

  // Xáo trộn lại thẻ ngữ pháp khi đang ở chế độ ngẫu nhiên
  const handleReshuffleCurrent = useCallback(() => {
    if (currentMode === 'flip') {
      applyFlipListOrder(shuffleArray(unitGrammarList));
    } else if (currentMode === 'quiz') {
      resetQuizSession(shuffleArray(unitGrammarList));
    }
  }, [currentMode, unitGrammarList, applyFlipListOrder, resetQuizSession]);

  // Bật/tắt chế độ toàn màn hình
  const toggleFullscreen = useCallback(() => {
    if (!isFullscreen) {
      const elem = (studyContainerRef.current || document.documentElement) as HTMLElement & {
        webkitRequestFullscreen?: () => void;
      };
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      } else if (elem.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => void;
      };
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) {
          doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        }
      }
      setIsFullscreen(false);
    }
  }, [isFullscreen]);

  // Đồng bộ trạng thái toàn màn hình khi người dùng bấm phím ESC trình duyệt
  useEffect(() => {
    const handleFullscreenChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const isNativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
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

  // Lắng nghe tương tác phím: 1, 2, 3, 4, Tab, Enter và mũi tên
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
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
    flipStudyList.length,
    flipFinished,
    quizAnswerChecked,
    quizActiveIndex,
    quizQuestions,
    quizFinished,
    isFullscreen,
    toggleFullscreen,
    handleToggleShuffle,
    handleMarkFlipResult,
    handleFlipCard,
    handleSkipQuizCard,
    handleNextQuizQuestion,
    handleSelectQuizOption
  ]);

  // Filter ngữ pháp
  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return unitGrammarList;
    const q = searchTerm.toLowerCase();
    return unitGrammarList.filter(item =>
      item.pattern.toLowerCase().includes(q) ||
      item.titleVi.toLowerCase().includes(q) ||
      (item.structure && item.structure.toLowerCase().includes(q)) ||
      (item.explanation && item.explanation.toLowerCase().includes(q))
    );
  }, [unitGrammarList, searchTerm]);

  const currentLevelBooks = (catalog && catalog[selectedLevel]) || [];

  return {
    selectedLevel,
    selectedBook,
    selectedUnit,
    unitGrammarList,
    loadingUnit,
    searchTerm,
    setSearchTerm,
    expandedItemId,
    setExpandedItemId,
    completedUnits,
    currentMode,
    setCurrentMode,
    slideDirection,
    isShuffle,
    isFullscreen,
    studyContainerRef,
    filteredList,
    currentLevelBooks,
    speakJapanese,
    handleSelectLevel,
    handleSelectBook,
    handleSelectUnit,
    handleBackToBooks,
    handleBackToUnits,
    handleSetShuffle,
    handleReshuffleCurrent,
    toggleFullscreen,
    ...flip,
    ...quiz
  };
};

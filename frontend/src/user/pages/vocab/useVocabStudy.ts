import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { kizunaService } from '../../services/kizunaService';
import { authService } from '../../services/authService';
import { progressService } from '../../services/progressService';
import { VocabularyItem, VocabularyBook, VocabularyUnit, VocabularyCatalog } from '../../types/kizuna';
import { VOCABULARY_CATALOG } from '../../data/vocabularyCatalog';
import { soundService } from '../../services/soundService';
import { JlptLevelKey, StudyMode, shuffleArray } from './vocabTypes';
import { useVocabFlip } from './useVocabFlip';
import { useVocabQuiz } from './useVocabQuiz';
import { useVocabTyping } from './useVocabTyping';
import { useVocabListening } from './useVocabListening';
import { useVocabSpeaking } from './useVocabSpeaking';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => void;
};

export function useVocabStudy() {
  const [catalog, setCatalog] = useState<VocabularyCatalog>(VOCABULARY_CATALOG);
  const [selectedLevel, setSelectedLevel] = useState<JlptLevelKey>('N5');
  const [selectedBook, setSelectedBook] = useState<VocabularyBook | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<VocabularyUnit | null>(null);

  const [unitVocabList, setUnitVocabList] = useState<VocabularyItem[]>([]);
  const [loadingUnit, setLoadingUnit] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const currentUserId = authService.getCurrentUser()?.id;
  const [completedUnits, setCompletedUnits] = useState<string[]>(() => {
    return currentUserId ? progressService.getCompletedVocabUnits(currentUserId) : [];
  });

  const [currentMode, setCurrentMode] = useState<StudyMode>('list');
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next');
  const [isShuffle, setIsShuffle] = useState(false);
  const isShuffleRef = useRef(isShuffle);
  useEffect(() => {
    isShuffleRef.current = isShuffle;
  }, [isShuffle]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const studyContainerRef = useRef<HTMLDivElement>(null);

  const markUnitCompleted = useCallback((unitId: string) => {
    setCompletedUnits(prev => (prev.includes(unitId) ? prev : [...prev, unitId]));
  }, []);

  const flip = useVocabFlip({
    unitVocabList,
    isShuffle,
    currentUserId,
    selectedBook,
    selectedUnit,
    setSlideDirection,
    onUnitCompleted: markUnitCompleted
  });

  const quiz = useVocabQuiz({
    isActive: currentMode === 'quiz',
    unitVocabList,
    isShuffle,
    currentUserId,
    selectedBook,
    selectedUnit,
    setSlideDirection,
    onUnitCompleted: markUnitCompleted
  });

  const typing = useVocabTyping({
    isActive: currentMode === 'typing',
    unitVocabList,
    isShuffle,
    currentUserId,
    selectedBook,
    selectedUnit,
    setSlideDirection,
    onUnitCompleted: markUnitCompleted
  });

  const listening = useVocabListening({
    isActive: currentMode === 'listening',
    unitVocabList,
    isShuffle,
    currentUserId,
    selectedBook,
    selectedUnit,
    setSlideDirection,
    onUnitCompleted: markUnitCompleted
  });

  const speaking = useVocabSpeaking({
    isActive: currentMode === 'speaking',
    unitVocabList,
    isShuffle,
    currentUserId,
    selectedBook,
    selectedUnit,
    setSlideDirection,
    onUnitCompleted: markUnitCompleted
  });

  const speakJapanese = useCallback((text: string) => {
    soundService.speakJapanese(text);
  }, []);

  // Tự động ngắt toàn bộ âm thanh khi người dùng rời khỏi trang từ vựng
  useEffect(() => {
    return () => {
      soundService.stop();
    };
  }, []);

  // Tải catalog lúc mount
  useEffect(() => {
    kizunaService.getVocabularyCatalog().then(cat => {
      if (cat) setCatalog(cat);
    });
  }, []);

  const { resetFlipForWords, applyFlipOrder, handleFlipCard, handleMarkFlipResult } = flip;
  const { resetQuizForWords, handleSkipQuizQuestion, handleNextQuizQuestion } = quiz;
  const { resetTypingForWords, handleSkipTypingCard, handleNextTypingQuestion } = typing;
  const { resetListeningForWords, handleSkipQuestion: handleSkipListening, handleNextQuestion: handleNextListening } = listening;
  const { resetSpeakingForWords } = speaking;

  // Tải từ vựng khi chọn Unit
  useEffect(() => {
    if (!selectedBook || !selectedUnit) {
      setUnitVocabList([]);
      return;
    }

    const bookId = selectedBook.bookId;
    const unitId = selectedUnit.unitId;

    async function loadUnitWords() {
      setLoadingUnit(true);
      try {
        const words = await kizunaService.getVocabularyByUnit(bookId, unitId);
        setUnitVocabList(words);

        const studyWords = isShuffleRef.current ? shuffleArray(words) : words;
        resetFlipForWords(studyWords);
        resetQuizForWords(studyWords);
        resetTypingForWords(studyWords);
        resetListeningForWords(studyWords);
        resetSpeakingForWords(studyWords);
      } catch (err) {
        console.error('Lỗi tải từ vựng:', err);
      } finally {
        setLoadingUnit(false);
      }
    }

    loadUnitWords();
  }, [selectedBook, selectedUnit, resetFlipForWords, resetQuizForWords, resetTypingForWords, resetListeningForWords, resetSpeakingForWords]);

  const handleSelectLevel = useCallback((lvl: JlptLevelKey) => {
    setSelectedLevel(lvl);
    setSelectedBook(null);
    setSelectedUnit(null);
    setSearchTerm('');
    setCurrentMode('list');
  }, []);

  const handleSelectBook = useCallback((book: VocabularyBook) => {
    setSelectedBook(book);
    setSelectedUnit(null);
    setSearchTerm('');
    setCurrentMode('list');
  }, []);

  const handleSelectUnit = useCallback((unit: VocabularyUnit) => {
    setSelectedUnit(unit);
    setSearchTerm('');
    setCurrentMode('list');
  }, []);

  const handleBackToBooks = useCallback(() => {
    setSelectedBook(null);
    setSelectedUnit(null);
    setSearchTerm('');
    setCurrentMode('list');
  }, []);

  const handleBackToUnits = useCallback(() => {
    setSelectedUnit(null);
    setSearchTerm('');
    setCurrentMode('list');
  }, []);

  const handleSetShuffle = useCallback((targetShuffle?: boolean) => {
    const nextShuffle = targetShuffle !== undefined ? targetShuffle : !isShuffle;
    setIsShuffle(nextShuffle);

    const nextList = nextShuffle ? shuffleArray(unitVocabList) : [...unitVocabList];
    if (currentMode === 'flip') {
      applyFlipOrder(nextList);
    } else if (currentMode === 'quiz') {
      resetQuizForWords(nextList);
    } else if (currentMode === 'typing') {
      resetTypingForWords(nextList);
    } else if (currentMode === 'listening') {
      resetListeningForWords(nextList);
    } else if (currentMode === 'speaking') {
      resetSpeakingForWords(nextList);
    }
  }, [isShuffle, unitVocabList, currentMode, applyFlipOrder, resetQuizForWords, resetTypingForWords, resetListeningForWords, resetSpeakingForWords]);

  const handleToggleShuffle = useCallback(() => {
    handleSetShuffle();
  }, [handleSetShuffle]);

  const handleReshuffleCurrent = useCallback(() => {
    const shuffled = shuffleArray(unitVocabList);
    if (currentMode === 'flip') {
      applyFlipOrder(shuffled);
    } else if (currentMode === 'quiz') {
      resetQuizForWords(shuffled);
    } else if (currentMode === 'typing') {
      resetTypingForWords(shuffled);
    } else if (currentMode === 'listening') {
      resetListeningForWords(shuffled);
    } else if (currentMode === 'speaking') {
      resetSpeakingForWords(shuffled);
    }
  }, [unitVocabList, currentMode, applyFlipOrder, resetQuizForWords, resetTypingForWords, resetListeningForWords, resetSpeakingForWords]);

  const toggleFullscreen = useCallback(() => {
    const doc = document as FullscreenDocument;
    if (!isFullscreen) {
      const elem = (studyContainerRef.current || document.documentElement) as FullscreenElement;
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      } else if (elem.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen();
      }
      setIsFullscreen(true);
    } else {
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
      const doc = document as FullscreenDocument;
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

  // Lắng nghe bàn phím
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

      if (currentMode === 'flip' && !flip.flipFinished && flip.flipStudyList.length > 0) {
        if (e.key === 'Tab') {
          e.preventDefault();
          handleMarkFlipResult(false);
          return;
        }

        if (isInput) return;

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
      } else if (currentMode === 'quiz' && !quiz.quizFinished) {
        if (e.key === 'Tab') {
          e.preventDefault();
          if (!quiz.quizAnswerChecked) {
            handleSkipQuizQuestion();
          } else {
            handleNextQuizQuestion();
          }
          return;
        }

        if (quiz.quizAnswerChecked && e.key === 'Enter') {
          e.preventDefault();
          handleNextQuizQuestion();
        }
      } else if (currentMode === 'typing' && !typing.typingFinished) {
        if (e.key === 'Tab') {
          e.preventDefault();
          if (!typing.typingAnswerChecked) {
            handleSkipTypingCard();
          } else {
            handleNextTypingQuestion();
          }
          return;
        }

        if (typing.typingAnswerChecked && e.key === 'Enter') {
          e.preventDefault();
          handleNextTypingQuestion();
        }
      } else if (currentMode === 'listening' && !listening.finished) {
        if (e.key === 'Tab') {
          e.preventDefault();
          if (!listening.answerChecked) {
            handleSkipListening();
          } else {
            handleNextListening();
          }
          return;
        }
        if (listening.answerChecked && e.key === 'Enter') {
          e.preventDefault();
          handleNextListening();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentMode,
    flip.flipFinished,
    flip.flipStudyList.length,
    quiz.quizFinished,
    quiz.quizAnswerChecked,
    typing.typingFinished,
    typing.typingAnswerChecked,
    listening.finished,
    listening.answerChecked,
    isFullscreen,
    toggleFullscreen,
    handleToggleShuffle,
    handleMarkFlipResult,
    handleFlipCard,
    handleSkipQuizQuestion,
    handleNextQuizQuestion,
    handleSkipTypingCard,
    handleNextTypingQuestion,
    handleSkipListening,
    handleNextListening
  ]);

  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return unitVocabList;
    const q = searchTerm.toLowerCase();
    return unitVocabList.filter(item =>
      item.term.toLowerCase().includes(q) ||
      item.reading.toLowerCase().includes(q) ||
      item.vietnameseMeaning.toLowerCase().includes(q) ||
      (item.sinoVietnamese && item.sinoVietnamese.toLowerCase().includes(q))
    );
  }, [unitVocabList, searchTerm]);

  const currentLevelBooks = catalog[selectedLevel] || [];

  return {
    selectedLevel,
    selectedBook,
    selectedUnit,
    unitVocabList,
    loadingUnit,
    searchTerm,
    setSearchTerm,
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
    flip,
    quiz,
    typing,
    listening,
    speaking
  };
}

import { useCallback, useEffect, useState } from 'react';
import { authService } from '../../services/authService';
import { progressService } from '../../services/progressService';
import { KanjiItem } from '../../types/kizuna';
import { buildQuizQuestions, JlptLevelKey, KanjiQuizQuestion, shuffleArray } from './kanjiConstants';

interface UseKanjiQuizParams {
  activeStudyPool: KanjiItem[];
  levelKanjiList: KanjiItem[];
  isShuffle: boolean;
  selectedLevel: JlptLevelKey;
  studyScope: 'page' | 'all';
  activePage: number;
  setSlideDirection: (dir: 'next' | 'prev') => void;
}

export const useKanjiQuiz = ({
  activeStudyPool,
  levelKanjiList,
  isShuffle,
  selectedLevel,
  studyScope,
  activePage,
  setSlideDirection
}: UseKanjiQuizParams) => {
  const [quizQuestions, setQuizQuestions] = useState<KanjiQuizQuestion[]>([]);
  const [quizActiveIndex, setQuizActiveIndex] = useState(0);
  const [quizSelectedOptionIndex, setQuizSelectedOptionIndex] = useState<number | null>(null);
  const [quizAnswerChecked, setQuizAnswerChecked] = useState(false);
  const [quizIsCorrect, setQuizIsCorrect] = useState(false);
  const [quizIsSkipped, setQuizIsSkipped] = useState(false);
  const [quizWrongQuestions, setQuizWrongQuestions] = useState<KanjiQuizQuestion[]>([]);
  const [quizSkippedQuestions, setQuizSkippedQuestions] = useState<KanjiQuizQuestion[]>([]);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const resetQuizWithQuestions = useCallback((questions: KanjiQuizQuestion[]) => {
    setQuizQuestions(questions);
    setQuizActiveIndex(0);
    setQuizSelectedOptionIndex(null);
    setQuizAnswerChecked(false);
    setQuizIsCorrect(false);
    setQuizIsSkipped(false);
    setQuizWrongQuestions([]);
    setQuizSkippedQuestions([]);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  }, []);

  // Khởi tạo Dạng 2: Trắc nghiệm khi đổi bài/chế độ
  const initQuizMode = useCallback((poolOverride?: KanjiItem[], shuffleOverride?: boolean) => {
    const pool = poolOverride ?? activeStudyPool;
    const shuffle = shuffleOverride ?? isShuffle;
    const list = shuffle ? shuffleArray(pool) : pool;
    const questions = buildQuizQuestions(list, levelKanjiList);
    resetQuizWithQuestions(questions);
  }, [activeStudyPool, isShuffle, levelKanjiList, resetQuizWithQuestions]);

  const handleSelectQuizOption = useCallback((optionIndex: number) => {
    if (quizAnswerChecked || quizQuestions.length === 0) return;

    const currentQuestion = quizQuestions[quizActiveIndex];
    if (!currentQuestion) return;

    const selectedOpt = currentQuestion.options[optionIndex];
    if (!selectedOpt) return;

    const isCorrect = selectedOpt.isCorrect;

    setQuizSelectedOptionIndex(optionIndex);
    setQuizIsCorrect(isCorrect);
    setQuizIsSkipped(false);
    setQuizAnswerChecked(true);

    if (isCorrect) {
      setQuizCorrectCount(prev => prev + 1);
    } else {
      setQuizWrongQuestions(prev => [...prev, currentQuestion]);
    }
  }, [quizAnswerChecked, quizQuestions, quizActiveIndex]);

  const handleSkipQuizCard = useCallback(() => {
    if (quizAnswerChecked || quizQuestions.length === 0) return;
    const currentQuestion = quizQuestions[quizActiveIndex];
    if (!currentQuestion) return;

    setQuizIsSkipped(true);
    setQuizIsCorrect(false);
    setQuizAnswerChecked(true);
    setQuizSkippedQuestions(prev => [...prev, currentQuestion]);
  }, [quizAnswerChecked, quizQuestions, quizActiveIndex]);

  const handleNextQuizQuestion = useCallback(() => {
    setSlideDirection('next');
    if (quizActiveIndex + 1 < quizQuestions.length) {
      setQuizActiveIndex(quizActiveIndex + 1);
      setQuizSelectedOptionIndex(null);
      setQuizAnswerChecked(false);
      setQuizIsCorrect(false);
      setQuizIsSkipped(false);
    } else {
      setQuizFinished(true);
      const currentUser = authService.getCurrentUser();
      if (currentUser?.id) {
        const wrongOrSkippedIds = new Set([
          ...quizWrongQuestions.map(q => q.item.id),
          ...quizSkippedQuestions.map(q => q.item.id)
        ]);
        const correctIds = quizQuestions
          .filter(q => !wrongOrSkippedIds.has(q.item.id))
          .map(q => q.item.id);
        if (correctIds.length > 0) {
          const exerciseKey = `kanji_${selectedLevel}_${studyScope === 'page' ? `p${activePage}` : 'all'}_quiz`;
          void progressService.saveKanjiProgress(
            currentUser.id,
            correctIds,
            exerciseKey,
            quizWrongQuestions.length === 0 && quizSkippedQuestions.length === 0
          );
        }
      }
    }
  }, [
    quizActiveIndex,
    quizQuestions,
    quizWrongQuestions,
    quizSkippedQuestions,
    selectedLevel,
    studyScope,
    activePage,
    setSlideDirection
  ]);

  const restartAllQuiz = useCallback(() => {
    initQuizMode();
  }, [initQuizMode]);

  const restartWrongOrSkippedQuiz = useCallback(() => {
    const combinedMap = new Map<string, KanjiQuizQuestion>();
    [...quizWrongQuestions, ...quizSkippedQuestions].forEach(q => combinedMap.set(q.item.id, q));
    const retryQuestions = Array.from(combinedMap.values());
    if (retryQuestions.length === 0) {
      restartAllQuiz();
      return;
    }
    const retryItems = retryQuestions.map(q => q.item);
    const rebuilt = buildQuizQuestions(isShuffle ? shuffleArray(retryItems) : retryItems, levelKanjiList);
    resetQuizWithQuestions(rebuilt);
  }, [quizWrongQuestions, quizSkippedQuestions, restartAllQuiz, isShuffle, levelKanjiList, resetQuizWithQuestions]);

  const applyShuffleToQuiz = useCallback((pool: KanjiItem[], shuffle: boolean) => {
    const nextList = shuffle ? shuffleArray(pool) : [...pool];
    const questions = buildQuizQuestions(nextList, levelKanjiList);
    resetQuizWithQuestions(questions);
  }, [levelKanjiList, resetQuizWithQuestions]);

  // Tự động chuyển thẻ sau 5 giây hiển thị kết quả ở Dạng 2
  useEffect(() => {
    if (!quizAnswerChecked || quizFinished) return;

    const timer = setTimeout(() => {
      handleNextQuizQuestion();
    }, 5000);

    return () => clearTimeout(timer);
  }, [quizAnswerChecked, quizActiveIndex, quizFinished, handleNextQuizQuestion]);

  return {
    quizQuestions,
    quizActiveIndex,
    quizSelectedOptionIndex,
    quizAnswerChecked,
    quizIsCorrect,
    quizIsSkipped,
    quizWrongQuestions,
    quizSkippedQuestions,
    quizCorrectCount,
    quizFinished,
    initQuizMode,
    handleSelectQuizOption,
    handleSkipQuizCard,
    handleNextQuizQuestion,
    restartAllQuiz,
    restartWrongOrSkippedQuiz,
    applyShuffleToQuiz
  };
};

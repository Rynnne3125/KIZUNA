import React, { useState, useEffect, useCallback } from 'react';
import { progressService } from '../../services/progressService';
import { VocabularyItem, VocabularyBook, VocabularyUnit } from '../../types/kizuna';
import { VocabQuizQuestion, shuffleArray, buildQuizQuestions } from './vocabTypes';

interface UseVocabQuizParams {
  isActive: boolean;
  unitVocabList: VocabularyItem[];
  isShuffle: boolean;
  currentUserId?: string;
  selectedBook: VocabularyBook | null;
  selectedUnit: VocabularyUnit | null;
  setSlideDirection: React.Dispatch<React.SetStateAction<'next' | 'prev'>>;
  onUnitCompleted: (unitId: string) => void;
}

export function useVocabQuiz({
  isActive,
  unitVocabList,
  isShuffle,
  currentUserId,
  selectedBook,
  selectedUnit,
  setSlideDirection,
  onUnitCompleted
}: UseVocabQuizParams) {
  const [quizQuestions, setQuizQuestions] = useState<VocabQuizQuestion[]>([]);
  const [quizActiveIndex, setQuizActiveIndex] = useState(0);
  const [quizSelectedOptionIndex, setQuizSelectedOptionIndex] = useState<number | null>(null);
  const [quizAnswerChecked, setQuizAnswerChecked] = useState(false);
  const [quizIsCorrect, setQuizIsCorrect] = useState(false);
  const [quizIsSkipped, setQuizIsSkipped] = useState(false);
  const [quizWrongQuestions, setQuizWrongQuestions] = useState<VocabQuizQuestion[]>([]);
  const [quizSkippedQuestions, setQuizSkippedQuestions] = useState<VocabQuizQuestion[]>([]);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const resetQuizForWords = useCallback((words: VocabularyItem[]) => {
    const questions = buildQuizQuestions(words);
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

  const initQuizMode = useCallback(() => {
    const list = isShuffle ? shuffleArray(unitVocabList) : unitVocabList;
    resetQuizForWords(list);
  }, [isShuffle, unitVocabList, resetQuizForWords]);

  const currentQuizQuestion = quizQuestions[quizActiveIndex];

  const handleSelectQuizOption = useCallback((optionIndex: number) => {
    if (quizAnswerChecked || !currentQuizQuestion) return;

    setQuizSelectedOptionIndex(optionIndex);
    setQuizAnswerChecked(true);

    const selectedOption = currentQuizQuestion.options[optionIndex];
    const isCorrect = selectedOption.isCorrect;

    setQuizIsCorrect(isCorrect);
    setQuizIsSkipped(false);

    if (isCorrect) {
      setQuizCorrectCount(prev => prev + 1);
    } else {
      setQuizWrongQuestions(prev => [...prev, currentQuizQuestion]);
    }
  }, [quizAnswerChecked, currentQuizQuestion]);

  const handleSkipQuizQuestion = useCallback(() => {
    if (quizAnswerChecked || !currentQuizQuestion) return;

    setQuizIsSkipped(true);
    setQuizIsCorrect(false);
    setQuizAnswerChecked(true);
    setQuizSelectedOptionIndex(null);
    setQuizSkippedQuestions(prev => [...prev, currentQuizQuestion]);
  }, [quizAnswerChecked, currentQuizQuestion]);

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
      if (currentUserId && selectedBook && selectedUnit) {
        const wrongOrSkippedIds = new Set([
          ...quizWrongQuestions.map(q => q.item.id),
          ...quizSkippedQuestions.map(q => q.item.id)
        ]);
        const correctIds = quizQuestions
          .filter(q => !wrongOrSkippedIds.has(q.item.id))
          .map(q => q.item.id);
        if (correctIds.length > 0) {
          progressService.saveVocabExerciseProgress(
            currentUserId,
            selectedBook.bookId,
            selectedUnit.unitId,
            unitVocabList.length,
            correctIds,
            'quiz'
          );
        }
        if (quizWrongQuestions.length === 0 && quizSkippedQuestions.length === 0) {
          onUnitCompleted(selectedUnit.unitId);
        }
      }
    }
  }, [
    quizActiveIndex,
    quizQuestions,
    quizWrongQuestions,
    quizSkippedQuestions,
    currentUserId,
    selectedBook,
    selectedUnit,
    unitVocabList.length,
    onUnitCompleted,
    setSlideDirection
  ]);

  const restartAllQuiz = initQuizMode;

  const restartWrongOrSkippedQuiz = useCallback(() => {
    const combinedMap = new Map<string, VocabQuizQuestion>();
    [...quizWrongQuestions, ...quizSkippedQuestions].forEach(q => combinedMap.set(q.item.id, q));
    let retryQuestions = Array.from(combinedMap.values());
    if (retryQuestions.length === 0) {
      restartAllQuiz();
      return;
    }
    if (isShuffle) {
      retryQuestions = shuffleArray(retryQuestions);
    }
    setQuizQuestions(retryQuestions);
    setQuizActiveIndex(0);
    setQuizSelectedOptionIndex(null);
    setQuizAnswerChecked(false);
    setQuizIsCorrect(false);
    setQuizIsSkipped(false);
    setQuizWrongQuestions([]);
    setQuizSkippedQuestions([]);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  }, [quizWrongQuestions, quizSkippedQuestions, isShuffle, restartAllQuiz]);

  // Tự động chuyển câu hỏi tiếp theo sau khi hiển thị kết quả đúng
  useEffect(() => {
    if (!isActive || !quizAnswerChecked || quizFinished || !quizIsCorrect) return;
    const timer = setTimeout(() => {
      handleNextQuizQuestion();
    }, 2800);
    return () => clearTimeout(timer);
  }, [isActive, quizAnswerChecked, quizActiveIndex, quizFinished, quizIsCorrect, handleNextQuizQuestion]);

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
    currentQuizQuestion,
    resetQuizForWords,
    initQuizMode,
    handleSelectQuizOption,
    handleSkipQuizQuestion,
    handleNextQuizQuestion,
    restartAllQuiz,
    restartWrongOrSkippedQuiz
  };
}

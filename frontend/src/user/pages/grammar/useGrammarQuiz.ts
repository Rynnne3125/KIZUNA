import React, { useCallback, useEffect, useState } from 'react';
import { progressService } from '../../services/progressService';
import { GrammarItem, GrammarUnit } from '../../types/kizuna';
import { buildQuizQuestions, GrammarQuizQuestion, shuffleArray } from './grammarTypes';

interface UseGrammarQuizParams {
  unitGrammarList: GrammarItem[];
  isShuffle: boolean;
  selectedUnit: GrammarUnit | null;
  currentUserId?: string;
  setSlideDirection: React.Dispatch<React.SetStateAction<'next' | 'prev'>>;
  onUnitCompleted: (unitId: string) => void;
}

export const useGrammarQuiz = ({
  unitGrammarList,
  isShuffle,
  selectedUnit,
  currentUserId,
  setSlideDirection,
  onUnitCompleted
}: UseGrammarQuizParams) => {
  // --- State Dạng 2: Bài tập Luyện Ghi Nhớ (Nhìn ví dụ chọn mẫu ngữ pháp) ---
  const [quizQuestions, setQuizQuestions] = useState<GrammarQuizQuestion[]>([]);
  const [quizActiveIndex, setQuizActiveIndex] = useState(0);
  const [quizSelectedOptionIndex, setQuizSelectedOptionIndex] = useState<number | null>(null);
  const [quizAnswerChecked, setQuizAnswerChecked] = useState(false);
  const [quizIsCorrect, setQuizIsCorrect] = useState(false);
  const [quizIsSkipped, setQuizIsSkipped] = useState(false);
  const [quizWrongQuestions, setQuizWrongQuestions] = useState<GrammarQuizQuestion[]>([]);
  const [quizSkippedQuestions, setQuizSkippedQuestions] = useState<GrammarQuizQuestion[]>([]);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const resetQuizSession = useCallback((studyItems: GrammarItem[]) => {
    const questions = buildQuizQuestions(studyItems);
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

  // --- LOGIC CHO DẠNG 2: BÀI TẬP NHÌN VÍ DỤ CHỌN MẪU NGỮ PHÁP ---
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
      if (currentUserId && selectedUnit) {
        const wrongOrSkippedIds = new Set([
          ...quizWrongQuestions.map(q => q.item.id),
          ...quizSkippedQuestions.map(q => q.item.id)
        ]);
        const correctIds = quizQuestions
          .filter(q => !wrongOrSkippedIds.has(q.item.id))
          .map(q => q.item.id);
        if (correctIds.length > 0) {
          progressService.saveGrammarExerciseProgress(
            currentUserId,
            selectedUnit.unitId,
            unitGrammarList.length,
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
    currentUserId,
    selectedUnit,
    quizWrongQuestions,
    quizSkippedQuestions,
    unitGrammarList.length,
    setSlideDirection,
    onUnitCompleted
  ]);

  const restartAllQuiz = useCallback(() => {
    const list = isShuffle ? shuffleArray(unitGrammarList) : unitGrammarList;
    resetQuizSession(list);
  }, [isShuffle, unitGrammarList, resetQuizSession]);

  const restartWrongOrSkippedQuiz = useCallback(() => {
    const combinedMap = new Map<string, GrammarQuizQuestion>();
    [...quizWrongQuestions, ...quizSkippedQuestions].forEach(q => combinedMap.set(q.item.id, q));
    const retryQuestions = Array.from(combinedMap.values());
    if (retryQuestions.length === 0) {
      restartAllQuiz();
      return;
    }
    const retryItems = retryQuestions.map(q => q.item);
    resetQuizSession(isShuffle ? shuffleArray(retryItems) : retryItems);
  }, [quizWrongQuestions, quizSkippedQuestions, restartAllQuiz, isShuffle, resetQuizSession]);

  // Tự động chuyển thẻ tiếp theo sau 5 giây hiển thị kết quả ở Dạng 2
  useEffect(() => {
    if (!quizAnswerChecked || quizFinished) return;

    const timer = setTimeout(() => {
      handleNextQuizQuestion();
    }, 5000);

    return () => clearTimeout(timer);
  }, [quizAnswerChecked, quizFinished, handleNextQuizQuestion]);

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
    currentQuestion: quizQuestions[quizActiveIndex],
    resetQuizSession,
    handleSelectQuizOption,
    handleSkipQuizCard,
    handleNextQuizQuestion,
    restartAllQuiz,
    restartWrongOrSkippedQuiz
  };
};

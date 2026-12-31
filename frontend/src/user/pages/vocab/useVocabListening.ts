import React, { useState, useEffect, useCallback } from 'react';
import { progressService } from '../../services/progressService';
import { practiceSessionService } from '../../services/practiceSessionService';
import { soundService } from '../../services/soundService';
import { VocabularyItem, VocabularyBook, VocabularyUnit } from '../../types/kizuna';
import { VocabQuizQuestion, shuffleArray, buildListeningQuestions } from './vocabTypes';

interface UseVocabListeningParams {
  isActive: boolean;
  unitVocabList: VocabularyItem[];
  isShuffle: boolean;
  currentUserId?: string;
  selectedBook: VocabularyBook | null;
  selectedUnit: VocabularyUnit | null;
  setSlideDirection: React.Dispatch<React.SetStateAction<'next' | 'prev'>>;
  onUnitCompleted: (unitId: string) => void;
}

export function useVocabListening({
  isActive,
  unitVocabList,
  isShuffle,
  currentUserId,
  selectedBook,
  selectedUnit,
  setSlideDirection,
  onUnitCompleted
}: UseVocabListeningParams) {
  const [questions, setQuestions] = useState<VocabQuizQuestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  const [answerChecked, setAnswerChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [isSkipped, setIsSkipped] = useState(false);
  const [wrongQuestions, setWrongQuestions] = useState<VocabQuizQuestion[]>([]);
  const [skippedQuestions, setSkippedQuestions] = useState<VocabQuizQuestion[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [speaker, setSpeaker] = useState<'female' | 'male'>('female');
  const [playbackRate, setPlaybackRate] = useState<number>(0.9);
  const [playing, setPlaying] = useState(false);

  const resetListeningForWords = useCallback((words: VocabularyItem[]) => {
    setQuestions(buildListeningQuestions(words));
    setActiveIndex(0);
    setSelectedOptionIndex(null);
    setAnswerChecked(false);
    setIsCorrect(false);
    setIsSkipped(false);
    setWrongQuestions([]);
    setSkippedQuestions([]);
    setCorrectCount(0);
    setFinished(false);
  }, []);

  const initListeningMode = useCallback(() => {
    const list = isShuffle ? shuffleArray(unitVocabList) : unitVocabList;
    resetListeningForWords(list);
  }, [isShuffle, unitVocabList, resetListeningForWords]);

  const currentQuestion = questions[activeIndex];

  const playCurrentAudio = useCallback(async (overrideSpeaker?: 'female' | 'male', overrideRate?: number) => {
    if (!currentQuestion) return;
    const text = currentQuestion.item.term || currentQuestion.item.reading;
    if (!text) return;
    setPlaying(true);
    try {
      await soundService.speakJapanese(text, overrideRate ?? playbackRate, overrideSpeaker ?? speaker);
    } finally {
      setPlaying(false);
    }
  }, [currentQuestion, playbackRate, speaker]);

  // Auto-play saved voice whenever entering listening mode or moving to next question
  useEffect(() => {
    if (!isActive || finished || !currentQuestion) return;
    const timer = setTimeout(() => {
      void playCurrentAudio();
    }, 260);
    return () => clearTimeout(timer);
  }, [isActive, activeIndex, finished, currentQuestion?.item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectOption = useCallback((optionIndex: number) => {
    if (answerChecked || !currentQuestion) return;
    setSelectedOptionIndex(optionIndex);
    setAnswerChecked(true);

    const ok = currentQuestion.options[optionIndex]?.isCorrect ?? false;
    setIsCorrect(ok);
    setIsSkipped(false);
    if (ok) {
      setCorrectCount(prev => prev + 1);
    } else {
      setWrongQuestions(prev => [...prev, currentQuestion]);
    }
  }, [answerChecked, currentQuestion]);

  const handleSkipQuestion = useCallback(() => {
    if (answerChecked || !currentQuestion) return;
    setIsSkipped(true);
    setIsCorrect(false);
    setAnswerChecked(true);
    setSelectedOptionIndex(null);
    setSkippedQuestions(prev => [...prev, currentQuestion]);
  }, [answerChecked, currentQuestion]);

  const handleNextQuestion = useCallback(() => {
    setSlideDirection('next');
    if (activeIndex + 1 < questions.length) {
      setActiveIndex(activeIndex + 1);
      setSelectedOptionIndex(null);
      setAnswerChecked(false);
      setIsCorrect(false);
      setIsSkipped(false);
    } else {
      setFinished(true);
      if (currentUserId && selectedBook && selectedUnit) {
        const wrongOrSkippedIds = new Set([
          ...wrongQuestions.map(q => q.item.id),
          ...skippedQuestions.map(q => q.item.id)
        ]);
        const correctIds = questions
          .filter(q => !wrongOrSkippedIds.has(q.item.id))
          .map(q => q.item.id);
        if (correctIds.length > 0) {
          progressService.saveVocabExerciseProgress(
            currentUserId,
            selectedBook.bookId,
            selectedUnit.unitId,
            unitVocabList.length,
            correctIds,
            'listening'
          );
        }
        if (wrongQuestions.length === 0 && skippedQuestions.length === 0) {
          onUnitCompleted(selectedUnit.unitId);
        }
        const total = questions.length;
        const weakItems = Array.from(new Set([
          ...wrongQuestions.map(q => q.item.term || q.item.reading),
          ...skippedQuestions.map(q => q.item.term || q.item.reading)
        ])).filter(Boolean);
        void practiceSessionService.recordSession({
          skill: 'LISTENING',
          level: selectedBook.bookName.match(/\bN[1-5]\b/)?.[0] || undefined,
          refId: selectedUnit.unitId,
          title: `${selectedUnit.unitTitle} (Luyện nghe)`,
          scorePercent: total > 0 ? Math.round((correctIds.length / total) * 100) : 0,
          totalItems: total,
          correctItems: correctIds.length,
          weakItems,
          coachMode: 'VOICEVOX'
        });
      }
    }
  }, [
    activeIndex,
    questions,
    wrongQuestions,
    skippedQuestions,
    currentUserId,
    selectedBook,
    selectedUnit,
    unitVocabList.length,
    onUnitCompleted,
    setSlideDirection
  ]);

  const restartWrongOrSkipped = useCallback(() => {
    const map = new Map<string, VocabQuizQuestion>();
    [...wrongQuestions, ...skippedQuestions].forEach(q => map.set(q.item.id, q));
    let retry = Array.from(map.values());
    if (retry.length === 0) {
      initListeningMode();
      return;
    }
    if (isShuffle) retry = shuffleArray(retry);
    setQuestions(retry);
    setActiveIndex(0);
    setSelectedOptionIndex(null);
    setAnswerChecked(false);
    setIsCorrect(false);
    setIsSkipped(false);
    setWrongQuestions([]);
    setSkippedQuestions([]);
    setCorrectCount(0);
    setFinished(false);
  }, [wrongQuestions, skippedQuestions, isShuffle, initListeningMode]);

  // Auto-advance after short delay when answer is correct
  useEffect(() => {
    if (!isActive || !answerChecked || finished || !isCorrect) return;
    const timer = setTimeout(() => {
      handleNextQuestion();
    }, 2400);
    return () => clearTimeout(timer);
  }, [isActive, answerChecked, activeIndex, finished, isCorrect, handleNextQuestion]);

  return {
    questions,
    activeIndex,
    currentQuestion,
    selectedOptionIndex,
    answerChecked,
    isCorrect,
    isSkipped,
    wrongCount: wrongQuestions.length,
    skippedCount: skippedQuestions.length,
    correctCount,
    finished,
    speaker,
    setSpeaker,
    playbackRate,
    setPlaybackRate,
    playing,
    resetListeningForWords,
    initListeningMode,
    playCurrentAudio,
    handleSelectOption,
    handleSkipQuestion,
    handleNextQuestion,
    restartWrongOrSkipped,
    restartAll: initListeningMode
  };
}

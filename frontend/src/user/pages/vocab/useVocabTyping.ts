import React, { useState, useEffect, useCallback } from 'react';
import { progressService } from '../../services/progressService';
import { VocabularyItem, VocabularyBook, VocabularyUnit } from '../../types/kizuna';
import { shuffleArray } from './vocabTypes';

interface UseVocabTypingParams {
  isActive: boolean;
  unitVocabList: VocabularyItem[];
  isShuffle: boolean;
  currentUserId?: string;
  selectedBook: VocabularyBook | null;
  selectedUnit: VocabularyUnit | null;
  setSlideDirection: React.Dispatch<React.SetStateAction<'next' | 'prev'>>;
  onUnitCompleted: (unitId: string) => void;
}

export function useVocabTyping({
  isActive,
  unitVocabList,
  isShuffle,
  currentUserId,
  selectedBook,
  selectedUnit,
  setSlideDirection,
  onUnitCompleted
}: UseVocabTypingParams) {
  const [typingStudyList, setTypingStudyList] = useState<VocabularyItem[]>([]);
  const [typingActiveIndex, setTypingActiveIndex] = useState(0);
  const [typingInput, setTypingInput] = useState('');
  const [typingAnswerChecked, setTypingAnswerChecked] = useState(false);
  const [typingIsCorrect, setTypingIsCorrect] = useState(false);
  const [typingIsSkipped, setTypingIsSkipped] = useState(false);
  const [typingWrongItems, setTypingWrongItems] = useState<VocabularyItem[]>([]);
  const [typingSkippedItems, setTypingSkippedItems] = useState<VocabularyItem[]>([]);
  const [typingCorrectCount, setTypingCorrectCount] = useState(0);
  const [typingFinished, setTypingFinished] = useState(false);

  const resetTypingForWords = useCallback((words: VocabularyItem[]) => {
    setTypingStudyList(words);
    setTypingActiveIndex(0);
    setTypingInput('');
    setTypingAnswerChecked(false);
    setTypingIsCorrect(false);
    setTypingIsSkipped(false);
    setTypingWrongItems([]);
    setTypingSkippedItems([]);
    setTypingCorrectCount(0);
    setTypingFinished(false);
  }, []);

  const initTypingMode = useCallback(() => {
    const list = isShuffle ? shuffleArray(unitVocabList) : unitVocabList;
    resetTypingForWords(list);
  }, [isShuffle, unitVocabList, resetTypingForWords]);

  const handleCheckTypingAnswer = useCallback((e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (typingAnswerChecked || typingStudyList.length === 0) return;

    const currentItem = typingStudyList[typingActiveIndex];
    if (!currentItem) return;

    const cleanInput = typingInput.trim().toLowerCase();
    if (!cleanInput) return;

    const validReadings = [
      currentItem.reading.toLowerCase(),
      (currentItem.hiragana || '').toLowerCase(),
      currentItem.term.toLowerCase()
    ].filter(Boolean);

    const isCorrect = validReadings.includes(cleanInput);

    setTypingIsCorrect(isCorrect);
    setTypingIsSkipped(false);
    setTypingAnswerChecked(true);

    if (isCorrect) {
      setTypingCorrectCount(prev => prev + 1);
    } else {
      setTypingWrongItems(prev => [...prev, currentItem]);
    }
  }, [typingAnswerChecked, typingStudyList, typingActiveIndex, typingInput]);

  const handleSkipTypingCard = useCallback(() => {
    if (typingAnswerChecked || typingStudyList.length === 0) return;
    const currentItem = typingStudyList[typingActiveIndex];
    if (!currentItem) return;

    setTypingIsSkipped(true);
    setTypingIsCorrect(false);
    setTypingAnswerChecked(true);
    setTypingSkippedItems(prev => [...prev, currentItem]);
  }, [typingAnswerChecked, typingStudyList, typingActiveIndex]);

  const handleNextTypingQuestion = useCallback(() => {
    setSlideDirection('next');
    if (typingActiveIndex + 1 < typingStudyList.length) {
      setTypingActiveIndex(typingActiveIndex + 1);
      setTypingInput('');
      setTypingAnswerChecked(false);
      setTypingIsCorrect(false);
      setTypingIsSkipped(false);
    } else {
      setTypingFinished(true);
      if (currentUserId && selectedBook && selectedUnit) {
        const wrongOrSkippedIds = new Set([
          ...typingWrongItems.map(i => i.id),
          ...typingSkippedItems.map(i => i.id)
        ]);
        const correctIds = typingStudyList
          .filter(i => !wrongOrSkippedIds.has(i.id))
          .map(i => i.id);
        if (correctIds.length > 0) {
          progressService.saveVocabExerciseProgress(
            currentUserId,
            selectedBook.bookId,
            selectedUnit.unitId,
            unitVocabList.length,
            correctIds,
            'typing'
          );
        }
        if (typingWrongItems.length === 0 && typingSkippedItems.length === 0) {
          onUnitCompleted(selectedUnit.unitId);
        }
      }
    }
  }, [
    typingActiveIndex,
    typingStudyList,
    typingWrongItems,
    typingSkippedItems,
    currentUserId,
    selectedBook,
    selectedUnit,
    unitVocabList.length,
    onUnitCompleted,
    setSlideDirection
  ]);

  const restartAllTyping = initTypingMode;

  const restartWrongOrSkippedTyping = useCallback(() => {
    const combinedMap = new Map<string, VocabularyItem>();
    [...typingWrongItems, ...typingSkippedItems].forEach(item => combinedMap.set(item.id, item));
    let retryList = Array.from(combinedMap.values());
    if (retryList.length === 0) {
      restartAllTyping();
      return;
    }
    if (isShuffle) {
      retryList = shuffleArray(retryList);
    }
    resetTypingForWords(retryList);
  }, [typingWrongItems, typingSkippedItems, isShuffle, restartAllTyping, resetTypingForWords]);

  // Tự động chuyển câu hỏi tiếp theo sau khi hiển thị kết quả đúng
  useEffect(() => {
    if (!isActive || !typingAnswerChecked || typingFinished || !typingIsCorrect) return;
    const timer = setTimeout(() => {
      handleNextTypingQuestion();
    }, 3200);
    return () => clearTimeout(timer);
  }, [isActive, typingAnswerChecked, typingActiveIndex, typingFinished, typingIsCorrect, handleNextTypingQuestion]);

  return {
    typingStudyList,
    typingActiveIndex,
    typingInput,
    setTypingInput,
    typingAnswerChecked,
    typingIsCorrect,
    typingIsSkipped,
    typingWrongItems,
    typingSkippedItems,
    typingCorrectCount,
    typingFinished,
    resetTypingForWords,
    initTypingMode,
    handleCheckTypingAnswer,
    handleSkipTypingCard,
    handleNextTypingQuestion,
    restartAllTyping,
    restartWrongOrSkippedTyping
  };
}

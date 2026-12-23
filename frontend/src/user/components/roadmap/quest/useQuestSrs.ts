import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SrsCardItem, shuffleArray } from './questTypes';

interface UseQuestSrsParams {
  displayVocabList: SrsCardItem[];
  onAutoSaveQuest: () => Promise<void>;
  onRoundFinished: (masteredIds: ReadonlySet<string>) => void;
  onToggleFullscreen: () => void;
}

export function useQuestSrs({
  displayVocabList,
  onAutoSaveQuest,
  onRoundFinished,
  onToggleFullscreen
}: UseQuestSrsParams) {
  const [isShuffle, setIsShuffle] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(new Set());
  const [learningIds, setLearningIds] = useState<Set<string>>(new Set());
  const [srsStudyList, setSrsStudyList] = useState<SrsCardItem[]>([]);
  const [srsFinished, setSrsFinished] = useState(false);

  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    active: boolean;
    pointerId: number;
  }>({
    x: 0,
    y: 0,
    time: 0,
    active: false,
    pointerId: -1
  });

  useEffect(() => {
    if (displayVocabList.length > 0) {
      setSrsStudyList(isShuffle ? shuffleArray(displayVocabList) : displayVocabList);
      setCardIndex(0);
      setIsFlipped(false);
      setMasteredIds(new Set());
      setLearningIds(new Set());
      setSrsFinished(false);
    }
  }, [displayVocabList, isShuffle]);

  const currentVocab = srsStudyList[cardIndex] || null;

  const handleNextCard = useCallback(
    (mastered?: boolean) => {
      if (!currentVocab || srsStudyList.length === 0) return;
      const cardId = String(currentVocab.id);
      const nextMastered = new Set(masteredIds);
      const nextLearning = new Set(learningIds);

      if (typeof mastered === 'boolean') {
        if (mastered) {
          nextMastered.add(cardId);
          nextLearning.delete(cardId);
        } else {
          nextLearning.add(cardId);
          nextMastered.delete(cardId);
        }
        setMasteredIds(nextMastered);
        setLearningIds(nextLearning);
      }

      setIsFlipped(false);
      setDragX(0);
      if (cardIndex < srsStudyList.length - 1) {
        setCardIndex(prev => prev + 1);
      } else {
        setSrsFinished(true);
        onRoundFinished(nextMastered);
        if (displayVocabList.length > 0 && nextMastered.size >= displayVocabList.length) {
          void onAutoSaveQuest();
        }
      }
    },
    [
      currentVocab,
      srsStudyList.length,
      masteredIds,
      learningIds,
      cardIndex,
      displayVocabList.length,
      onRoundFinished,
      onAutoSaveQuest
    ]
  );

  const handleFinishSrsRound = () => {
    setIsFlipped(false);
    setDragX(0);
    setSrsFinished(true);
    onRoundFinished(masteredIds);
    if (displayVocabList.length > 0 && masteredIds.size >= displayVocabList.length) {
      void onAutoSaveQuest();
    }
  };

  const handleRestartSrsAll = () => {
    setSrsStudyList(isShuffle ? shuffleArray(displayVocabList) : displayVocabList);
    setCardIndex(0);
    setIsFlipped(false);
    setMasteredIds(new Set());
    setLearningIds(new Set());
    setSrsFinished(false);
  };

  const handleRestartSrsUnlearned = () => {
    const unlearned = displayVocabList.filter(item => !masteredIds.has(String(item.id)));
    if (unlearned.length === 0) {
      handleRestartSrsAll();
      return;
    }
    setSrsStudyList(isShuffle ? shuffleArray(unlearned) : unlearned);
    setCardIndex(0);
    setIsFlipped(false);
    setSrsFinished(false);
  };

  useEffect(() => {
    if (srsFinished) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextCard(true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNextCard(false);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        onToggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [srsFinished, handleNextCard, onToggleFullscreen]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, [role="button"]')) {
      return;
    }
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      active: true,
      pointerId: e.pointerId
    };
    setIsDragging(true);
    setDragX(0);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current.active) return;
    const diffX = e.clientX - dragStartRef.current.x;
    const diffY = e.clientY - dragStartRef.current.y;

    if (Math.abs(diffX) > Math.abs(diffY)) {
      const damp = Math.abs(diffX) > 130 ? 130 + (Math.abs(diffX) - 130) * 0.25 : Math.abs(diffX);
      setDragX(diffX < 0 ? -damp : damp);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragStartRef.current.active) return;
    try {
      if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      }
    } catch {}

    const duration = Date.now() - dragStartRef.current.time;
    const distance = dragX;
    const absDistance = Math.abs(distance);

    dragStartRef.current.active = false;
    setIsDragging(false);
    setDragX(0);

    if (absDistance < 10 && duration < 350) {
      setIsFlipped(prev => !prev);
      return;
    }

    const isSwipe = absDistance > 50 || (absDistance > 25 && duration < 250);
    if (isSwipe) {
      handleNextCard(distance > 0);
    }
  };

  const handlePointerCancel = () => {
    dragStartRef.current.active = false;
    setIsDragging(false);
    setDragX(0);
  };

  return {
    isShuffle,
    setIsShuffle,
    cardIndex,
    isFlipped,
    masteredIds,
    srsStudyList,
    srsFinished,
    dragX,
    isDragging,
    currentVocab,
    handleNextCard,
    handleFinishSrsRound,
    handleRestartSrsAll,
    handleRestartSrsUnlearned,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel
  };
}

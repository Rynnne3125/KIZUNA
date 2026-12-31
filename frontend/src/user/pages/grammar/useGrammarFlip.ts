import React, { useCallback, useRef, useState } from 'react';
import { progressService } from '../../services/progressService';
import { buildGrammarCardPayload, savedCardsService } from '../../services/savedCardsService';
import { GrammarItem, GrammarUnit } from '../../types/kizuna';
import { shuffleArray } from './grammarTypes';

interface UseGrammarFlipParams {
  unitGrammarList: GrammarItem[];
  isShuffle: boolean;
  selectedUnit: GrammarUnit | null;
  currentUserId?: string;
  setSlideDirection: React.Dispatch<React.SetStateAction<'next' | 'prev'>>;
  onUnitCompleted: (unitId: string) => void;
}

export const useGrammarFlip = ({
  unitGrammarList,
  isShuffle,
  selectedUnit,
  currentUserId,
  setSlideDirection,
  onUnitCompleted
}: UseGrammarFlipParams) => {
  // --- State Dạng 1: Flashcard Lật 3D SRS ---
  const [flipActiveIndex, setFlipActiveIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(new Set());
  const [learningIds, setLearningIds] = useState<Set<string>>(new Set());
  const [flipStudyList, setFlipStudyList] = useState<GrammarItem[]>([]);
  const [flipFinished, setFlipFinished] = useState(false);

  // --- Drag / Swipe state cho Flashcard (Áp dụng cho cả Web chuột lẫn App điện thoại) ---
  const [dragX, setDragX] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; time: number; active: boolean; pointerId: number }>({
    x: 0,
    y: 0,
    time: 0,
    active: false,
    pointerId: -1
  });

  const resetFlipSession = useCallback((studyItems: GrammarItem[]) => {
    setFlipStudyList(studyItems);
    setFlipActiveIndex(0);
    setIsFlipped(false);
    setMasteredIds(new Set());
    setLearningIds(new Set());
    setFlipFinished(false);
  }, []);

  const applyFlipListOrder = useCallback((studyItems: GrammarItem[]) => {
    setFlipStudyList(studyItems);
    setFlipActiveIndex(0);
    setIsFlipped(false);
    setFlipFinished(false);
  }, []);

  // --- LOGIC CHO DẠNG 1: LẬT THẺ 3D ---
  const handleFlipCard = useCallback(() => {
    setIsFlipped(prev => !prev);
  }, []);

  const handleMarkFlipResult = useCallback((mastered: boolean) => {
    if (flipStudyList.length === 0) return;
    const currentItem = flipStudyList[flipActiveIndex];
    if (!currentItem) return;

    if (mastered) {
      setMasteredIds(prev => new Set(prev).add(currentItem.id));
      setLearningIds(prev => {
        const next = new Set(prev);
        next.delete(currentItem.id);
        return next;
      });
    } else {
      setLearningIds(prev => new Set(prev).add(currentItem.id));
      if (currentUserId) {
        void savedCardsService.saveCard(buildGrammarCardPayload(currentItem, 'UNLEARNED')).catch(() => {});
      }
    }

    setSlideDirection('next');
    if (flipActiveIndex + 1 < flipStudyList.length) {
      setFlipActiveIndex(flipActiveIndex + 1);
      setIsFlipped(false);
    } else {
      setFlipFinished(true);
      const finalMastered = mastered ? new Set(masteredIds).add(currentItem.id) : masteredIds;
      if (finalMastered.size > 0 && currentUserId && selectedUnit) {
        progressService.saveGrammarExerciseProgress(
          currentUserId,
          selectedUnit.unitId,
          unitGrammarList.length,
          Array.from(finalMastered),
          'flip'
        );
        if (finalMastered.size === unitGrammarList.length) {
          onUnitCompleted(selectedUnit.unitId);
        }
      }
    }
  }, [flipStudyList, flipActiveIndex, masteredIds, currentUserId, selectedUnit, unitGrammarList.length, setSlideDirection, onUnitCompleted]);

  // --- XỬ LÝ SWIPE / DRAG CHO CẢ WEB (CHUỘT) LẪN APP (CẢM ỨNG ĐIỆN THOẠI) ---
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
    } catch {
      // Ignore pointer capture errors on unsupported targets
    }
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
    } catch {
      // Ignore pointer release errors
    }

    const duration = Date.now() - dragStartRef.current.time;
    const distance = dragX;
    const absDistance = Math.abs(distance);

    dragStartRef.current.active = false;
    setIsDragging(false);
    setDragX(0);

    // Chạm / click nhẹ (< 10px và < 350ms) -> Lật thẻ
    if (absDistance < 10 && duration < 350) {
      handleFlipCard();
      return;
    }

    // Vuốt ngang (> 50px hoặc lướt nhanh > 25px dưới 250ms)
    const isSwipe = absDistance > 50 || (absDistance > 25 && duration < 250);
    if (isSwipe) {
      handleMarkFlipResult(distance > 0);
    }
  };

  const handlePointerCancel = () => {
    dragStartRef.current.active = false;
    setIsDragging(false);
    setDragX(0);
  };

  const restartAllFlip = useCallback(() => {
    const list = isShuffle ? shuffleArray(unitGrammarList) : unitGrammarList;
    resetFlipSession(list);
  }, [isShuffle, unitGrammarList, resetFlipSession]);

  const restartUnlearnedFlip = useCallback(() => {
    let unlearned = unitGrammarList.filter(item => learningIds.has(item.id));
    if (unlearned.length === 0) {
      restartAllFlip();
      return;
    }
    if (isShuffle) {
      unlearned = shuffleArray(unlearned);
    }
    applyFlipListOrder(unlearned);
  }, [unitGrammarList, learningIds, isShuffle, restartAllFlip, applyFlipListOrder]);

  return {
    flipActiveIndex,
    isFlipped,
    masteredIds,
    learningIds,
    flipStudyList,
    flipFinished,
    dragX,
    isDragging,
    resetFlipSession,
    applyFlipListOrder,
    handleFlipCard,
    handleMarkFlipResult,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    restartAllFlip,
    restartUnlearnedFlip
  };
};

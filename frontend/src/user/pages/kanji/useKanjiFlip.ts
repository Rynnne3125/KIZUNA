import React, { useCallback, useRef, useState } from 'react';
import { authService } from '../../services/authService';
import { progressService } from '../../services/progressService';
import { buildKanjiCardPayload, savedCardsService } from '../../services/savedCardsService';
import { KanjiItem } from '../../types/kizuna';
import { JlptLevelKey, shuffleArray } from './kanjiConstants';

interface UseKanjiFlipParams {
  activeStudyPool: KanjiItem[];
  isShuffle: boolean;
  selectedLevel: JlptLevelKey;
  studyScope: 'page' | 'all';
  activePage: number;
  setSlideDirection: (dir: 'next' | 'prev') => void;
}

export const useKanjiFlip = ({
  activeStudyPool,
  isShuffle,
  selectedLevel,
  studyScope,
  activePage,
  setSlideDirection
}: UseKanjiFlipParams) => {
  const [flipActiveIndex, setFlipActiveIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(new Set());
  const [learningIds, setLearningIds] = useState<Set<string>>(new Set());
  const [flipStudyList, setFlipStudyList] = useState<KanjiItem[]>([]);
  const [flipFinished, setFlipFinished] = useState(false);

  // Drag / Swipe state cho Flashcard (Áp dụng cho cả Web chuột lẫn App điện thoại)
  const [dragX, setDragX] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number; time: number; active: boolean; pointerId: number }>({
    x: 0,
    y: 0,
    time: 0,
    active: false,
    pointerId: -1
  });

  // Khởi tạo Dạng 1: Flashcard khi đổi bài/chế độ
  const initFlipMode = useCallback((poolOverride?: KanjiItem[], shuffleOverride?: boolean) => {
    const pool = poolOverride ?? activeStudyPool;
    const shuffle = shuffleOverride ?? isShuffle;
    const list = shuffle ? shuffleArray(pool) : [...pool];
    setFlipStudyList(list);
    setFlipActiveIndex(0);
    setIsFlipped(false);
    setMasteredIds(new Set());
    setLearningIds(new Set());
    setFlipFinished(false);
  }, [activeStudyPool, isShuffle]);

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
      const currentUser = authService.getCurrentUser();
      if (currentUser?.id) {
        void savedCardsService.saveCard(buildKanjiCardPayload(currentItem, 'UNLEARNED', selectedLevel)).catch(() => {});
      }
    }

    setSlideDirection('next');
    if (flipActiveIndex + 1 < flipStudyList.length) {
      setFlipActiveIndex(flipActiveIndex + 1);
      setIsFlipped(false);
    } else {
      setFlipFinished(true);
      const currentUser = authService.getCurrentUser();
      const finalMastered = mastered ? new Set(masteredIds).add(currentItem.id) : masteredIds;
      if (finalMastered.size > 0 && currentUser?.id) {
        const exerciseKey = `kanji_${selectedLevel}_${studyScope === 'page' ? `p${activePage}` : 'all'}_flip`;
        void progressService.saveKanjiProgress(
          currentUser.id,
          Array.from(finalMastered),
          exerciseKey,
          finalMastered.size === flipStudyList.length
        );
      }
    }
  }, [flipStudyList, flipActiveIndex, masteredIds, selectedLevel, studyScope, activePage, setSlideDirection]);

  // Xử lý Swipe / Drag cho cả Web (chuột) lẫn App (cảm ứng điện thoại)
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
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
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragStartRef.current.active) return;
    const diffX = e.clientX - dragStartRef.current.x;
    const diffY = e.clientY - dragStartRef.current.y;

    if (Math.abs(diffX) > Math.abs(diffY)) {
      const damp = Math.abs(diffX) > 130 ? 130 + (Math.abs(diffX) - 130) * 0.25 : Math.abs(diffX);
      setDragX(diffX < 0 ? -damp : damp);
    }
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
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

    // Chạm / click nhẹ (< 10px và < 350ms) -> Lật thẻ
    if (absDistance < 10 && duration < 350) {
      handleFlipCard();
      return;
    }

    // Vuốt ngang (> 50px hoặc lướt nhanh > 25px dưới 250ms)
    const isSwipe = absDistance > 50 || (absDistance > 25 && duration < 250);
    if (isSwipe) {
      if (distance > 0) {
        handleMarkFlipResult(true);
      } else {
        handleMarkFlipResult(false);
      }
    }
  }, [dragX, handleFlipCard, handleMarkFlipResult]);

  const handlePointerCancel = useCallback(() => {
    dragStartRef.current.active = false;
    setIsDragging(false);
    setDragX(0);
  }, []);

  const restartAllFlip = useCallback(() => {
    initFlipMode();
  }, [initFlipMode]);

  const restartUnlearnedFlip = useCallback(() => {
    let unlearned = activeStudyPool.filter(item => learningIds.has(item.id));
    if (unlearned.length === 0) {
      restartAllFlip();
      return;
    }
    if (isShuffle) {
      unlearned = shuffleArray(unlearned);
    }
    setFlipStudyList(unlearned);
    setFlipActiveIndex(0);
    setIsFlipped(false);
    setFlipFinished(false);
  }, [activeStudyPool, learningIds, isShuffle, restartAllFlip]);

  const applyShuffleToFlip = useCallback((pool: KanjiItem[], shuffle: boolean) => {
    const nextList = shuffle ? shuffleArray(pool) : [...pool];
    setFlipStudyList(nextList);
    setFlipActiveIndex(0);
    setIsFlipped(false);
    setFlipFinished(false);
  }, []);

  return {
    flipActiveIndex,
    isFlipped,
    masteredIds,
    learningIds,
    flipStudyList,
    flipFinished,
    dragX,
    isDragging,
    initFlipMode,
    handleFlipCard,
    handleMarkFlipResult,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    restartAllFlip,
    restartUnlearnedFlip,
    applyShuffleToFlip
  };
};

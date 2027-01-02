import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  RotateCcw,
  X
} from 'lucide-react';
import {
  SavedSrsCard,
  formatSrsError,
  savedCardsService
} from '../../services/savedCardsService';
import { soundService } from '../../services/soundService';
import { VocabShuffleToggle } from '../../pages/vocab/VocabShuffleToggle';
import { SavedReviewFlipCard } from './SavedReviewFlipCard';

interface SavedCardsReviewModalProps {
  isOpen: boolean;
  cards: SavedSrsCard[];
  onClose: () => void;
  onCardRemoved?: (itemId: string) => void;
}

function shuffleCards<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const SavedCardsReviewModal: React.FC<SavedCardsReviewModalProps> = ({
  isOpen,
  cards,
  onClose,
  onCardRemoved
}) => {
  const [deck, setDeck] = useState<SavedSrsCard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next');
  const [isShuffle, setIsShuffle] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rememberedIds, setRememberedIds] = useState<string[]>([]);
  const [lapseCards, setLapseCards] = useState<SavedSrsCard[]>([]);
  const [finished, setFinished] = useState(false);

  // Pointer drag / swipe state matching VocabFlipView ergonomics
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartXRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);

  const resetDeck = useCallback((source: SavedSrsCard[], shuffle: boolean) => {
    setDeck(shuffle ? shuffleCards(source) : [...source]);
    setIndex(0);
    setFlipped(false);
    setSlideDirection('next');
    setSubmitting(false);
    setErrorMsg(null);
    setRememberedIds([]);
    setLapseCards([]);
    setFinished(false);
    setDragX(0);
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      resetDeck(cards, false);
      setIsShuffle(false);
      setIsFullscreen(false);
    } else {
      soundService.stop();
    }
  }, [isOpen, cards, resetDeck]);

  const current = deck[index];

  const handleSetShuffle = (nextShuffle: boolean) => {
    setIsShuffle(nextShuffle);
    resetDeck(cards, nextShuffle);
  };

  const handleReshuffle = () => {
    resetDeck(cards, true);
  };

  const handleRate = useCallback(async (quality: 1 | 3 | 4 | 5) => {
    if (!current || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSlideDirection(quality >= 3 ? 'next' : 'prev');
    try {
      await savedCardsService.reviewCard(current.itemId, quality);
      if (quality >= 3) {
        setRememberedIds(prev => (prev.includes(current.itemId) ? prev : [...prev, current.itemId]));
      } else {
        setLapseCards(prev => (prev.some(c => c.itemId === current.itemId) ? prev : [...prev, current]));
      }
      if (index + 1 < deck.length) {
        setIndex(prev => prev + 1);
        setFlipped(false);
      } else {
        setFinished(true);
      }
    } catch (err) {
      setErrorMsg(formatSrsError(err, 'chấm điểm thẻ ôn tập'));
    } finally {
      setSubmitting(false);
      setDragX(0);
      setIsDragging(false);
    }
  }, [current, deck.length, index, submitting]);

  const handleRemoveCurrent = async () => {
    if (!current || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await savedCardsService.removeCard(current.itemId);
      onCardRemoved?.(current.itemId);
      const nextDeck = deck.filter(c => c.itemId !== current.itemId);
      setDeck(nextDeck);
      if (nextDeck.length === 0) {
        onClose();
        return;
      }
      if (index >= nextDeck.length) {
        setFinished(true);
      } else {
        setFlipped(false);
      }
    } catch (err) {
      setErrorMsg(formatSrsError(err, 'bỏ lưu thẻ'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (submitting || finished) return;
    pointerStartXRef.current = e.clientX;
    dragMovedRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointerStartXRef.current === null || !isDragging) return;
    const dx = e.clientX - pointerStartXRef.current;
    if (Math.abs(dx) > 6) dragMovedRef.current = true;
    setDragX(dx);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartXRef.current === null) return;
    const dx = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    setIsDragging(false);
    if (Math.abs(dx) > 85) {
      void handleRate(dx > 0 ? 4 : 1);
    } else if (!dragMovedRef.current) {
      setDragX(0);
      setFlipped(prev => !prev);
    } else {
      setDragX(0);
    }
  };

  const handlePointerCancel = () => {
    pointerStartXRef.current = null;
    setIsDragging(false);
    setDragX(0);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'Escape') {
        if (isFullscreen) setIsFullscreen(false);
        else onClose();
        return;
      }
      if (finished || !current || submitting) return;
      if (e.key === 'f' || e.key === 'F') {
        setIsFullscreen(prev => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setFlipped(prev => !prev);
      } else if (e.key === 'ArrowLeft' || e.key === 'Tab') {
        e.preventDefault();
        void handleRate(1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        void handleRate(4);
      } else if (flipped) {
        if (e.key === '1') void handleRate(1);
        if (e.key === '2') void handleRate(3);
        if (e.key === '3') void handleRate(4);
        if (e.key === '4') void handleRate(5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, finished, flipped, handleRate, isFullscreen, isOpen, onClose, submitting]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs ${isFullscreen ? 'p-0' : 'p-3 sm:p-6'}`}
      role="dialog"
      aria-modal="true"
      aria-label="Ôn tập thẻ đã lưu và chưa thuộc"
    >
      <style>{`
        @keyframes cardSlideInNext {
          0% { opacity: 0; transform: translateX(36px) scale(0.985); }
          100% { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes cardSlideInPrev {
          0% { opacity: 0; transform: translateX(-36px) scale(0.985); }
          100% { opacity: 1; transform: translateX(0) scale(1); }
        }
      `}</style>

      <div
        className={`w-full bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col ${
          isFullscreen ? 'h-full rounded-none max-w-none' : 'max-w-2xl rounded-3xl max-h-[92vh]'
        }`}
      >
        {/* Header matching VocabFlipView */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 flex-wrap">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white font-jp-serif">
              {!finished && deck.length > 0 ? `Thẻ ${index + 1} / ${deck.length}` : 'Ôn Thẻ Đã Lưu'}
            </h3>
            {!finished && deck.length > 1 && (
              <VocabShuffleToggle
                isShuffle={isShuffle}
                onSetShuffle={handleSetShuffle}
                onReshuffle={handleReshuffle}
                orderedTitle="Sắp xếp thẻ theo thứ tự có sẵn"
                shuffleTitle="Xáo trộn thẻ ngẫu nhiên"
                reshuffleTitle="Xáo trộn lại thẻ"
                paddingX={8}
              />
            )}
          </div>

          <div className="flex items-center gap-2">
            {!finished && (
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                Đã thuộc: <b className="text-emerald-700 dark:text-emerald-400">{rememberedIds.length}</b> | Chưa thuộc: <b className="text-rose-600 dark:text-rose-400">{lapseCards.length}</b>
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsFullscreen(prev => !prev)}
              aria-label={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ ôn thẻ"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Progress bar matching VocabFlipView */}
        {!finished && deck.length > 0 && (
          <div className="h-1 bg-stone-200 dark:bg-slate-800">
            <div
              className="h-full bg-rose-600 transition-all duration-200"
              style={{ width: `${((index + 1) / Math.max(1, deck.length)) * 100}%` }}
            />
          </div>
        )}

        <div className={`p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col ${isFullscreen ? 'justify-center max-w-2xl w-full mx-auto' : ''}`}>
          {errorMsg && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {!finished && current ? (
            <div className="space-y-4">
              {/* Compact mobile counters */}
              <div className="sm:hidden flex items-center justify-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span>Đã thuộc: <b className="text-emerald-700 dark:text-emerald-400">{rememberedIds.length}</b></span>
                <span>Chưa thuộc: <b className="text-rose-600 dark:text-rose-400">{lapseCards.length}</b></span>
              </div>

              <SavedReviewFlipCard
                card={current}
                activeIndex={index}
                slideDirection={slideDirection}
                isFullscreen={isFullscreen}
                isDragging={isDragging}
                dragX={dragX}
                isFlipped={flipped}
                submitting={submitting}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                onSpeak={txt => void soundService.speakJapanese(txt)}
                onRemove={() => void handleRemoveCurrent()}
              />

              {/* Circular swipe-parity buttons (identical feel to VocabFlipView) */}
              <div className="flex items-center justify-center gap-8 sm:gap-12 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRate(1)}
                  aria-label="Chưa thuộc"
                  className="flex flex-col items-center gap-1.5 group cursor-pointer disabled:opacity-50"
                >
                  <span className="w-14 h-14 sm:w-12 sm:h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-[1.5px] border-rose-300 dark:border-rose-800 inline-flex items-center justify-center shadow-xs transition-transform group-hover:scale-105 group-active:scale-95">
                    <ChevronLeft className="w-7 h-7 sm:w-6 sm:h-6" strokeWidth={2.5} />
                  </span>
                  <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Chưa thuộc</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRate(4)}
                  aria-label="Đã thuộc"
                  className="flex flex-col items-center gap-1.5 group cursor-pointer disabled:opacity-50"
                >
                  <span className="w-14 h-14 sm:w-12 sm:h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-[1.5px] border-emerald-300 dark:border-emerald-800 inline-flex items-center justify-center shadow-xs transition-transform group-hover:scale-105 group-active:scale-95">
                    <ChevronRight className="w-7 h-7 sm:w-6 sm:h-6" strokeWidth={2.5} />
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Đã thuộc</span>
                </button>
              </div>

              {/* Subtle optional fine FSRS buttons only after flipping */}
              {flipped && (
                <div className="flex items-center justify-center gap-2 pt-0.5 flex-wrap">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(3)}
                    className="px-3 py-1 rounded-full border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Hơi khó (ôn sớm)
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(5)}
                    className="px-3 py-1 rounded-full border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Rất dễ (giãn dài)
                  </button>
                </div>
              )}

              {/* Touch-first caption with desktop shortcut hint hidden on mobile */}
              <div className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span>Chạm thẻ để lật · Vuốt trái: chưa thuộc · Vuốt phải: đã thuộc</span>
                <span className="hidden sm:inline"> · Phím Space / ← →</span>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center space-y-5 max-w-md mx-auto w-full">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-2xl font-jp-serif font-bold">
                完
              </div>
              <div>
                <h4 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  Hoàn thành lượt ôn tập
                </h4>
                {lapseCards.length > 0 && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                    {lapseCards.length} thẻ chưa thuộc sẽ được nhắc lại sau 10 phút.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5">
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">覚えた · ĐÃ THUỘC</div>
                  <div className="text-2xl font-black text-emerald-800 dark:text-emerald-200 mt-1">{rememberedIds.length}</div>
                </div>
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3.5">
                  <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">まだ · CHƯA THUỘC</div>
                  <div className="text-2xl font-black text-rose-800 dark:text-rose-200 mt-1">{lapseCards.length}</div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {lapseCards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => resetDeck(lapseCards, isShuffle)}
                    className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Ôn lại các thẻ chưa thuộc ({lapseCards.length} thẻ)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetDeck(cards, isShuffle)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Ôn lại tất cả ({cards.length} thẻ)
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-semibold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

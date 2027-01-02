import React from 'react';
import { Trash2, Volume2 } from 'lucide-react';
import { SakuraFallingBackground } from '../SakuraFallingBackground';
import {
  SavedSrsCard,
  SrsCardType,
  isCardFailed
} from '../../services/savedCardsService';

const TYPE_LABEL: Record<SrsCardType, { label: string; kanji: string; cls: string }> = {
  VOCABULARY: {
    label: 'Từ vựng',
    kanji: '語',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
  },
  KANJI: {
    label: 'Kanji',
    kanji: '漢',
    cls: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
  },
  GRAMMAR: {
    label: 'Ngữ pháp',
    kanji: '文',
    cls: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
  }
};

interface SavedReviewFlipCardProps {
  card: SavedSrsCard;
  activeIndex: number;
  slideDirection: 'next' | 'prev';
  isFullscreen: boolean;
  isDragging: boolean;
  dragX: number;
  isFlipped: boolean;
  submitting: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  onSpeak: (text: string) => void;
  onRemove: () => void;
}

export const SavedReviewFlipCard: React.FC<SavedReviewFlipCardProps> = ({
  card,
  activeIndex,
  slideDirection,
  isFullscreen,
  isDragging,
  dragX,
  isFlipped,
  submitting,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onSpeak,
  onRemove
}) => {
  const meta = TYPE_LABEL[card.itemType] || TYPE_LABEL.VOCABULARY;
  const speakText = card.itemType === 'VOCABULARY' ? card.subtitle || card.title || '' : card.title || '';

  return (
    <div
      key={`${card.itemId}-${activeIndex}`}
      className="relative w-full"
      style={{
        perspective: 1000,
        minHeight: isFullscreen ? 400 : 340,
        animation: `${slideDirection === 'next' ? 'cardSlideInNext' : 'cardSlideInPrev'} 0.3s cubic-bezier(0.22, 1, 0.36, 1) both`
      }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        className={`relative w-full select-none ${isDragging ? 'cursor-grabbing' : 'cursor-pointer'}`}
        style={{
          minHeight: isFullscreen ? 400 : 340,
          transformStyle: 'preserve-3d',
          transition: isDragging ? 'none' : 'transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
          transform: `translateX(${dragX}px) rotate(${dragX * 0.04}deg) ${isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)'}`,
          touchAction: 'pan-y'
        }}
      >
        {/* Drag right feedback */}
        {dragX > 20 && (
          <div
            className="absolute top-5 left-5 z-30 pointer-events-none bg-emerald-600 text-white px-3.5 py-1.5 rounded-lg font-extrabold text-xs tracking-wide shadow-lg"
            style={{
              opacity: Math.min(1, (dragX - 20) / 40),
              transform: 'rotate(-8deg)'
            }}
          >
            ✓ ĐÃ THUỘC
          </div>
        )}

        {/* Drag left feedback */}
        {dragX < -20 && (
          <div
            className="absolute top-5 right-5 z-30 pointer-events-none bg-rose-600 text-white px-3.5 py-1.5 rounded-lg font-extrabold text-xs tracking-wide shadow-lg"
            style={{
              opacity: Math.min(1, (-dragX - 20) / 40),
              transform: 'rotate(8deg)'
            }}
          >
            ✕ CHƯA THUỘC
          </div>
        )}

        {/* FRONT FACE */}
        <div
          className="absolute inset-0 rounded-[20px] border border-stone-200 dark:border-slate-700 bg-gradient-to-br from-white to-stone-50 dark:from-slate-800 dark:to-slate-900 px-6 py-12 flex flex-col items-center justify-center text-center shadow-md overflow-hidden"
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden'
          }}
        >
          <SakuraFallingBackground />

          <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5 flex-wrap max-w-[60%]">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-extrabold font-jp-serif ${meta.cls}`}>
              {meta.kanji} {meta.label}
            </span>
            {card.level && (
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                {card.level}
              </span>
            )}
            {isCardFailed(card) && (
              <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                Chưa thuộc
              </span>
            )}
          </div>

          <div className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5">
            {speakText && (
              <button
                type="button"
                aria-label="Nghe phát âm"
                onPointerDown={e => e.stopPropagation()}
                onClick={e => {
                  e.stopPropagation();
                  onSpeak(speakText);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 border border-stone-300 dark:border-slate-600 text-stone-700 dark:text-slate-200 text-xs font-semibold hover:border-emerald-400 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Phát âm</span>
              </button>
            )}
            <button
              type="button"
              disabled={submitting}
              aria-label="Bỏ lưu thẻ"
              title="Bỏ lưu khỏi danh sách ôn"
              onPointerDown={e => e.stopPropagation()}
              onClick={e => {
                e.stopPropagation();
                onRemove();
              }}
              className="p-1.5 rounded-full bg-white/90 dark:bg-slate-800 border border-stone-300 dark:border-slate-600 text-stone-400 hover:text-rose-600 hover:border-rose-300 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative z-10 space-y-2.5 max-w-md">
            <div className={`${isFullscreen ? 'text-5xl' : 'text-4xl'} font-black text-slate-900 dark:text-slate-100 font-jp-serif break-words leading-tight`}>
              {card.title || card.itemId}
            </div>
            {card.subtitle && card.itemType !== 'VOCABULARY' && (
              <div className="text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-400">
                {card.subtitle}
              </div>
            )}
            <p className="text-xs text-slate-400 dark:text-slate-500 pt-2">
              Chạm vào thẻ để xem đáp án
            </p>
          </div>
        </div>

        {/* BACK FACE */}
        <div
          className="absolute inset-0 rounded-[20px] border border-stone-200 dark:border-slate-700 bg-gradient-to-br from-white to-stone-50 dark:from-slate-800 dark:to-slate-900 px-6 py-12 flex flex-col items-center justify-center text-center shadow-md overflow-hidden"
          style={{
            transform: 'rotateY(180deg)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden'
          }}
        >
          <SakuraFallingBackground />

          <span className="absolute top-4 left-4 z-10 text-[11px] font-extrabold font-jp-serif text-blue-700 dark:text-blue-300 bg-blue-50/90 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-md">
            意味 · Ý NGHĨA
          </span>

          <div className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5">
            {speakText && (
              <button
                type="button"
                aria-label="Nghe phát âm"
                onPointerDown={e => e.stopPropagation()}
                onClick={e => {
                  e.stopPropagation();
                  onSpeak(speakText);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-800 border border-stone-300 dark:border-slate-600 text-stone-700 dark:text-slate-200 text-xs font-semibold hover:border-emerald-400 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Phát âm</span>
              </button>
            )}
          </div>

          <div className="relative z-10 w-full max-w-md space-y-3">
            {card.subtitle && (
              <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                {card.subtitle}
              </div>
            )}
            <div className={`${isFullscreen ? 'text-3xl' : 'text-2xl'} font-extrabold text-rose-700 dark:text-rose-400 break-words`}>
              {card.meaningVi || 'Chưa có mô tả nghĩa cho thẻ này.'}
            </div>
            {card.exampleJp && (
              <div className="rounded-xl bg-white/90 dark:bg-slate-950/60 border border-stone-200 dark:border-slate-700 border-l-[3px] border-l-rose-600 p-3 text-left text-xs space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100 font-jp-sans leading-relaxed">
                    {card.exampleJp}
                  </span>
                  <button
                    type="button"
                    aria-label="Nghe câu ví dụ"
                    onPointerDown={e => e.stopPropagation()}
                    onClick={e => {
                      e.stopPropagation();
                      onSpeak(card.exampleJp || '');
                    }}
                    className="text-slate-400 hover:text-emerald-600 cursor-pointer shrink-0 p-0.5"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {card.exampleVi && (
                  <p className="text-slate-600 dark:text-slate-400">{card.exampleVi}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

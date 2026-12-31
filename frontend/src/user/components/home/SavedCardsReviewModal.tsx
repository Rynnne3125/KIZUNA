import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Trash2,
  Volume2,
  X
} from 'lucide-react';
import {
  SavedSrsCard,
  SrsCardType,
  formatSrsError,
  isCardFailed,
  savedCardsService
} from '../../services/savedCardsService';
import { soundService } from '../../services/soundService';

interface SavedCardsReviewModalProps {
  isOpen: boolean;
  cards: SavedSrsCard[];
  onClose: () => void;
  onCardRemoved?: (itemId: string) => void;
}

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

export const SavedCardsReviewModal: React.FC<SavedCardsReviewModalProps> = ({
  isOpen,
  cards,
  onClose,
  onCardRemoved
}) => {
  const [deck, setDeck] = useState<SavedSrsCard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rememberedIds, setRememberedIds] = useState<string[]>([]);
  const [lapseCards, setLapseCards] = useState<SavedSrsCard[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDeck(cards);
      setIndex(0);
      setFlipped(false);
      setSubmitting(false);
      setErrorMsg(null);
      setRememberedIds([]);
      setLapseCards([]);
      setFinished(false);
    }
  }, [isOpen, cards]);

  const current = deck[index];

  const handleRate = async (quality: 1 | 3 | 4 | 5) => {
    if (!current || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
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
    }
  };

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

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (finished || !current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped(prev => !prev);
      } else if (flipped && !submitting) {
        if (e.key === '1') void handleRate(1);
        if (e.key === '2') void handleRate(3);
        if (e.key === '3') void handleRate(4);
        if (e.key === '4') void handleRate(5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!isOpen) return null;

  const meta = current ? TYPE_LABEL[current.itemType] || TYPE_LABEL.VOCABULARY : TYPE_LABEL.VOCABULARY;
  const speakText = current
    ? current.itemType === 'VOCABULARY'
      ? current.subtitle || current.title || ''
      : current.title || ''
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Ôn tập thẻ đã lưu và chưa thuộc"
    >
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white font-jp-serif">
              Ôn Thẻ Đã Lưu & Chưa Thuộc
            </h3>
            {!finished && deck.length > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Thẻ {index + 1} / {deck.length} • Lịch ôn FSRS-5
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ ôn thẻ"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Bar */}
        {!finished && deck.length > 0 && (
          <div className="h-1.5 bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${((index + 1) / Math.max(1, deck.length)) * 100}%` }}
            />
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {!finished && current ? (
            <>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setFlipped(prev => !prev)}
                onKeyDown={e => {
                  if (e.key === 'Enter') setFlipped(prev => !prev);
                }}
                className="min-h-[260px] rounded-2xl border border-stone-200 dark:border-slate-700 bg-gradient-to-br from-white to-stone-50 dark:from-slate-800 dark:to-slate-900 p-6 flex flex-col justify-between cursor-pointer select-none shadow-xs"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.cls}`}>
                      <span className="font-jp-serif">{meta.kanji}</span>
                      {meta.label}
                    </span>
                    {current.level && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                        {current.level}
                      </span>
                    )}
                    {isCardFailed(current) && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                        Chưa thuộc
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {speakText && (
                      <button
                        type="button"
                        aria-label="Nghe phát âm"
                        onClick={e => {
                          e.stopPropagation();
                          void soundService.speakJapanese(speakText);
                        }}
                        className="p-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={submitting}
                      aria-label="Bỏ lưu thẻ này"
                      title="Bỏ lưu thẻ khỏi danh sách ôn"
                      onClick={e => {
                        e.stopPropagation();
                        void handleRemoveCurrent();
                      }}
                      className="p-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="my-6 text-center space-y-2.5">
                  <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white font-jp-serif break-words">
                    {current.title || current.itemId}
                  </div>
                  {!flipped ? (
                    <p className="text-xs text-slate-400 dark:text-slate-500 pt-2">
                      Chạm vào thẻ hoặc nhấn Space để xem nghĩa & ví dụ
                    </p>
                  ) : (
                    <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-slate-700">
                      {current.subtitle && (
                        <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                          {current.subtitle}
                        </div>
                      )}
                      <div className="text-lg font-extrabold text-rose-700 dark:text-rose-400">
                        {current.meaningVi || 'Chưa có mô tả nghĩa cho thẻ này.'}
                      </div>
                      {current.exampleJp && (
                        <div className="rounded-xl bg-white/90 dark:bg-slate-950/60 border border-stone-200 dark:border-slate-700 p-3 text-left text-xs space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100 font-jp-sans">
                              {current.exampleJp}
                            </span>
                            <button
                              type="button"
                              aria-label="Nghe câu ví dụ"
                              onClick={e => {
                                e.stopPropagation();
                                void soundService.speakJapanese(current.exampleJp || '');
                              }}
                              className="text-slate-400 hover:text-emerald-600 cursor-pointer shrink-0"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {current.exampleVi && (
                            <p className="text-slate-600 dark:text-slate-400">{current.exampleVi}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="text-[11px] text-center text-slate-400">
                  {flipped ? 'Phím tắt: 1 Chưa thuộc • 2 Khó • 3 Nhớ rồi • 4 Rất dễ' : 'Chưa thuộc sẽ được nhắc lại sau 10 phút'}
                </div>
              </div>

              {flipped ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(1)}
                    className="py-2.5 px-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-extrabold hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                  >
                    <div>1. Chưa thuộc</div>
                    <div className="text-[10px] font-medium opacity-80">10 phút</div>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(3)}
                    className="py-2.5 px-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-extrabold hover:bg-amber-100 cursor-pointer disabled:opacity-50"
                  >
                    <div>2. Khó</div>
                    <div className="text-[10px] font-medium opacity-80">Ôn sớm</div>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(4)}
                    className="py-2.5 px-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                  >
                    <div>3. Nhớ rồi</div>
                    <div className="text-[10px] font-medium opacity-90">+5 pts</div>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(5)}
                    className="py-2.5 px-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-xs font-extrabold hover:bg-teal-100 cursor-pointer disabled:opacity-50"
                  >
                    <div>4. Rất dễ</div>
                    <div className="text-[10px] font-medium opacity-80">Giãn dài</div>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setFlipped(true)}
                  className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-extrabold cursor-pointer"
                >
                  Lật xem đáp án (Space)
                </button>
              )}
            </>
          ) : (
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Hoàn thành lượt ôn tập
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Lịch ôn FSRS-5 đã được cập nhật cho từng thẻ.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3">
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Đã nhớ</div>
                  <div className="text-2xl font-black text-emerald-800 dark:text-emerald-200">{rememberedIds.length}</div>
                </div>
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3">
                  <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Cần ôn lại</div>
                  <div className="text-2xl font-black text-rose-800 dark:text-rose-200">{lapseCards.length}</div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
                {lapseCards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeck(lapseCards);
                      setIndex(0);
                      setFlipped(false);
                      setLapseCards([]);
                      setFinished(false);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Ôn lại {lapseCards.length} thẻ chưa thuộc
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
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

import React, { useMemo, useState } from 'react';
import { Bookmark, List, Play, RefreshCw } from 'lucide-react';
import { useSavedCards } from '../../hooks/useSavedCards';
import {
  SavedSrsCard,
  SrsCardType,
  isCardDue,
  isCardFailed
} from '../../services/savedCardsService';
import { SavedCardsReviewModal } from './SavedCardsReviewModal';
import { SavedCardsListModal } from './SavedCardsListModal';

interface SavedCardsReviewSectionProps {
  userId?: string;
}

const TYPE_OPTIONS: Array<{ id: 'ALL' | SrsCardType; label: string }> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'VOCABULARY', label: 'Từ' },
  { id: 'GRAMMAR', label: 'Ngữ pháp' },
  { id: 'KANJI', label: 'Kanji' }
];

/**
 * Compact fixed-height summary card on HomePage for saved and unlearned FSRS-5 cards.
 * Full list browsing with search and pagination opens in SavedCardsListModal so HomePage stays concise.
 */
export const SavedCardsReviewSection: React.FC<SavedCardsReviewSectionProps> = ({ userId }) => {
  const { cards, loading, error, busyIds, reload, removeCard } = useSavedCards(userId);
  const [typeFilter, setTypeFilter] = useState<'ALL' | SrsCardType>('ALL');
  const [reviewDeck, setReviewDeck] = useState<SavedSrsCard[] | null>(null);
  const [listOpen, setListOpen] = useState(false);

  const nowMs = Date.now();

  const filteredAll = useMemo(
    () => cards.filter(c => typeFilter === 'ALL' || c.itemType === typeFilter),
    [cards, typeFilter]
  );

  const stats = useMemo(() => {
    let dueCount = 0;
    let unlearnedCount = 0;
    for (const c of filteredAll) {
      if (isCardFailed(c)) unlearnedCount++;
      if (isCardDue(c, nowMs)) dueCount++;
    }
    return { total: filteredAll.length, dueCount, unlearnedCount };
  }, [filteredAll, nowMs]);

  const dueDeck = useMemo(
    () => filteredAll.filter(c => isCardDue(c, nowMs)),
    [filteredAll, nowMs]
  );

  if (!userId) return null;

  const primaryDeck = dueDeck.length > 0 ? dueDeck : filteredAll;
  const primaryLabel = dueDeck.length > 0 ? `Ôn ngay (${dueDeck.length})` : `Ôn lại (${filteredAll.length})`;

  return (
    <section className="h-full bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-emerald-100 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4 transition-colors">
      <div className="space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="hanko-seal px-1.5 py-0.5 text-[10px]">復</span>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                Ôn tập FSRS-5
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Bookmark className="w-4 h-4 text-emerald-600 shrink-0" />
              Thẻ Đã Lưu & Chưa Thuộc
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void reload()}
            disabled={loading}
            aria-label="Làm mới danh sách thẻ ôn tập"
            title="Làm mới"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 hover:border-emerald-400 cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/70 py-2.5 px-2">
            <div className="text-xl font-black text-amber-800 dark:text-amber-300 leading-none">{stats.dueCount}</div>
            <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 mt-1">Cần ôn</div>
          </div>
          <div className="rounded-2xl bg-rose-50/75 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/70 py-2.5 px-2">
            <div className="text-xl font-black text-rose-700 dark:text-rose-300 leading-none">{stats.unlearnedCount}</div>
            <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 mt-1">Chưa thuộc</div>
          </div>
          <div className="rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/70 py-2.5 px-2">
            <div className="text-xl font-black text-emerald-700 dark:text-emerald-300 leading-none">{stats.total}</div>
            <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 mt-1">Đã lưu</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TYPE_OPTIONS.map(opt => {
            const active = typeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
            {error}
          </div>
        )}

        {!error && cards.length === 0 && !loading && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Bấm <b>Lưu ôn</b> ở Từ vựng, Ngữ pháp, Kanji hoặc Sơ đồ Kanji — hoặc vuốt <b>Chưa học</b> để gom thẻ về đây.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          disabled={primaryDeck.length === 0}
          onClick={() => setReviewDeck(primaryDeck)}
          className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed shadow-xs"
        >
          <Play className="w-3.5 h-3.5 fill-current shrink-0" />
          <span className="truncate">{primaryLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => setListOpen(true)}
          className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-emerald-400 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <List className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Danh sách ({cards.length})</span>
        </button>
      </div>

      <SavedCardsListModal
        isOpen={listOpen}
        cards={cards}
        initialTypeFilter={typeFilter}
        busyIds={busyIds}
        onClose={() => setListOpen(false)}
        onRemoveCard={removeCard}
        onStartReview={deck => setReviewDeck(deck)}
      />

      <SavedCardsReviewModal
        isOpen={Boolean(reviewDeck)}
        cards={reviewDeck || []}
        onClose={() => {
          setReviewDeck(null);
          void reload();
        }}
      />
    </section>
  );
};

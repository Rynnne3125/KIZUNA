import React, { useEffect, useMemo, useState } from 'react';
import { Play, Search, Trash2, Volume2, X } from 'lucide-react';
import {
  SavedSrsCard,
  SrsCardType,
  isCardDue,
  isCardFailed
} from '../../services/savedCardsService';
import { soundService } from '../../services/soundService';

interface SavedCardsListModalProps {
  isOpen: boolean;
  cards: SavedSrsCard[];
  initialTypeFilter?: 'ALL' | SrsCardType;
  busyIds: Set<string>;
  onClose: () => void;
  onRemoveCard: (itemId: string) => Promise<boolean>;
  onStartReview: (deck: SavedSrsCard[]) => void;
}

const PAGE_SIZE = 20;

const TYPE_OPTIONS: Array<{ id: 'ALL' | SrsCardType; label: string }> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'VOCABULARY', label: 'Từ vựng' },
  { id: 'GRAMMAR', label: 'Ngữ pháp' },
  { id: 'KANJI', label: 'Kanji' }
];

const STATUS_OPTIONS: Array<{ id: 'ALL' | 'DUE' | 'UNLEARNED'; label: string }> = [
  { id: 'ALL', label: 'Tất cả trạng thái' },
  { id: 'DUE', label: 'Cần ôn hôm nay' },
  { id: 'UNLEARNED', label: 'Chưa thuộc' }
];

function getTypeBadge(type: SrsCardType) {
  if (type === 'KANJI') {
    return { text: 'Kanji', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800' };
  }
  if (type === 'GRAMMAR') {
    return { text: 'Ngữ pháp', cls: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800' };
  }
  return { text: 'Từ vựng', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' };
}

function getStatusPill(card: SavedSrsCard, nowMs: number) {
  if (isCardFailed(card)) {
    return { text: 'Chưa thuộc', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800' };
  }
  if (card.repetitionLevel === 0) {
    return { text: 'Mới lưu', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' };
  }
  if (isCardDue(card, nowMs)) {
    return { text: 'Đến hạn', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' };
  }
  return { text: `${Math.max(1, card.intervalDays || 1)} ngày`, cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' };
}

export const SavedCardsListModal: React.FC<SavedCardsListModalProps> = ({
  isOpen,
  cards,
  initialTypeFilter = 'ALL',
  busyIds,
  onClose,
  onRemoveCard,
  onStartReview
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | SrsCardType>(initialTypeFilter);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DUE' | 'UNLEARNED'>('ALL');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    if (isOpen) {
      setTypeFilter(initialTypeFilter);
      setStatusFilter('ALL');
      setSearch('');
      setVisibleLimit(PAGE_SIZE);
    }
  }, [isOpen, initialTypeFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const nowMs = Date.now();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter(c => {
      if (typeFilter !== 'ALL' && c.itemType !== typeFilter) return false;
      if (statusFilter === 'UNLEARNED' && !isCardFailed(c)) return false;
      if (statusFilter === 'DUE' && !isCardDue(c, nowMs)) return false;
      if (q) {
        const hay = `${c.title || ''} ${c.subtitle || ''} ${c.meaningVi || ''} ${c.exampleJp || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cards, typeFilter, statusFilter, search, nowMs]);

  if (!isOpen) return null;

  const visibleCards = filtered.slice(0, visibleLimit);
  const remainingCount = filtered.length - visibleCards.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Danh sách thẻ đã lưu và chưa thuộc"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-jp-serif">
              Danh Sách Thẻ Đã Lưu ({filtered.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tìm kiếm, lọc và quản lý toàn bộ thẻ ôn tập cá nhân.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách thẻ đã lưu"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-stone-50/60 dark:bg-slate-950/40">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Tìm chữ Nhật, cách đọc hoặc nghĩa tiếng Việt..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {TYPE_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(opt.id);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                    typeFilter === opt.id
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value as 'ALL' | 'DUE' | 'UNLEARNED');
                setVisibleLimit(PAGE_SIZE);
              }}
              aria-label="Lọc trạng thái thẻ"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200"
            >
              {STATUS_OPTIONS.map(s => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable paginated list */}
        <div className="flex-1 overflow-y-auto px-5 py-3 divide-y divide-slate-100 dark:divide-slate-800">
          {visibleCards.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              {cards.length === 0
                ? 'Chưa có thẻ nào được lưu. Bấm "Lưu ôn" ở Từ vựng, Ngữ pháp, Kanji hoặc Sơ đồ Kanji liên quan.'
                : 'Không tìm thấy thẻ nào khớp bộ lọc hiện tại.'}
            </div>
          ) : (
            visibleCards.map(card => {
              const typeBadge = getTypeBadge(card.itemType);
              const status = getStatusPill(card, nowMs);
              const speakText = card.itemType === 'VOCABULARY' ? card.subtitle || card.title || '' : card.title || '';
              return (
                <div
                  key={card.itemId}
                  className="py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-black text-base text-slate-900 dark:text-white font-jp-serif">
                        {card.title || card.itemId}
                      </span>
                      {card.subtitle && (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          {card.subtitle}
                        </span>
                      )}
                      <span className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${typeBadge.cls}`}>
                        {typeBadge.text}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${status.cls}`}>
                        {status.text}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {card.meaningVi || 'Chưa có nghĩa ngắn.'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    {speakText && (
                      <button
                        type="button"
                        aria-label={`Nghe ${card.title || card.itemId}`}
                        onClick={() => void soundService.speakJapanese(speakText)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyIds.has(card.itemId)}
                      aria-label={`Xóa thẻ ${card.title || card.itemId}`}
                      onClick={() => void onRemoveCard(card.itemId)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {remainingCount > 0 && (
            <div className="pt-3 pb-1 text-center">
              <button
                type="button"
                onClick={() => setVisibleLimit(prev => prev + PAGE_SIZE)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-400 cursor-pointer"
              >
                Xem thêm {Math.min(PAGE_SIZE, remainingCount)} thẻ (còn {remainingCount} thẻ)
              </button>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-stone-50/60 dark:bg-slate-950/40">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Hiển thị {visibleCards.length}/{filtered.length} thẻ
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => {
                onClose();
                onStartReview(filtered);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Ôn nhóm này ({filtered.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

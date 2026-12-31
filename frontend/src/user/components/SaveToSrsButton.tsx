import React from 'react';
import { Bookmark, BookmarkCheck, Loader2 } from 'lucide-react';

interface SaveToSrsButtonProps {
  saved: boolean;
  isUnlearned?: boolean;
  busy?: boolean;
  compact?: boolean;
  label?: string;
  savedLabel?: string;
  onClick: () => void;
  className?: string;
}

/**
 * Reusable Wa-Modern bookmark toggle saving/removing a study card from the HomePage SRS deck.
 */
export const SaveToSrsButton: React.FC<SaveToSrsButtonProps> = ({
  saved,
  isUnlearned = false,
  busy = false,
  compact = false,
  label = 'Lưu ôn',
  savedLabel,
  onClick,
  className = ''
}) => {
  const effectiveSavedLabel = savedLabel ?? (isUnlearned ? 'Chưa thuộc' : 'Đã lưu');
  const titleText = saved
    ? isUnlearned
      ? 'Thẻ đang nằm trong mục Chưa thuộc trên Trang chủ — bấm để bỏ lưu'
      : 'Đã lưu vào mục Ôn tập trên Trang chủ — bấm để bỏ lưu'
    : 'Lưu thẻ này vào mục Ôn tập trên Trang chủ';

  const toneClasses = saved
    ? isUnlearned
      ? 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
      : 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
    : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-emerald-400 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={saved}
      aria-label={titleText}
      title={titleText}
      onClick={e => {
        e.stopPropagation();
        onClick();
      }}
      className={`inline-flex items-center justify-center gap-1 rounded-full border font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
        compact ? 'h-7 px-2 text-[11px]' : 'h-7 px-2.5 text-xs'
      } ${toneClasses} ${className}`}
    >
      {busy ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : saved ? (
        <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Bookmark className="w-3.5 h-3.5 shrink-0" />
      )}
      {!compact && <span>{saved ? effectiveSavedLabel : label}</span>}
    </button>
  );
};

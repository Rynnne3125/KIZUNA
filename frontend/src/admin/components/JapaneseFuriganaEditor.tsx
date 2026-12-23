import React, { useMemo, useRef, useState } from 'react';
import { Underline, Sparkles, Eraser, Code2, Eye, Check, X } from 'lucide-react';
import {
  htmlToFriendlyJapanese,
  friendlyJapaneseToHtml,
  stripFuriganaFromHtml,
  extractFuriganaTokens,
  updateNthFuriganaInHtml
} from '../utils/jpRichText';

interface JapaneseFuriganaEditorProps {
  label: string;
  value: string;
  onChange: (nextHtml: string) => void;
  rows?: number;
  placeholder?: string;
  compact?: boolean;
}

export const JapaneseFuriganaEditor: React.FC<JapaneseFuriganaEditorProps> = ({
  label,
  value,
  onChange,
  rows = 2,
  placeholder,
  compact = false
}) => {
  const [rawHtmlMode, setRawHtmlMode] = useState(false);
  const [rubyPrompt, setRubyPrompt] = useState<{
    start: number;
    end: number;
    selectedText: string;
    reading: string;
  } | null>(null);
  const [editingChipIdx, setEditingChipIdx] = useState<number | null>(null);
  const [editingChipReading, setEditingChipReading] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const displayText = useMemo(
    () => (rawHtmlMode ? value || '' : htmlToFriendlyJapanese(value || '')),
    [rawHtmlMode, value]
  );

  const furiganaTokens = useMemo(() => extractFuriganaTokens(value || ''), [value]);

  const handleTextChange = (nextText: string) => {
    if (rawHtmlMode) {
      onChange(nextText);
    } else {
      onChange(friendlyJapaneseToHtml(nextText));
    }
  };

  const applySelectionTransform = (
    transform: (selected: string, full: string, start: number, end: number) => string | null
  ) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = displayText.slice(start, end);
    const replacement = transform(selected, displayText, start, end);
    if (replacement === null) return;
    const nextText = displayText.slice(0, start) + replacement + displayText.slice(end);
    handleTextChange(nextText);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const cursor = start + replacement.length;
        textareaRef.current.setSelectionRange(cursor, cursor);
      }
    });
  };

  const handleToggleUnderline = () => {
    applySelectionTransform(selected => {
      const target = selected || 'Từ cần gạch chân';
      if (rawHtmlMode) {
        if (target.startsWith('<u>') && target.endsWith('</u>')) {
          return target.slice(3, -4);
        }
        return `<u>${target}</u>`;
      }
      if (target.startsWith('__') && target.endsWith('__')) {
        return target.slice(2, -2);
      }
      return `__${target}__`;
    });
  };

  const handleOpenAddFurigana = () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = displayText.slice(start, end).trim();
    setRubyPrompt({
      start,
      end,
      selectedText: selected || '漢字',
      reading: ''
    });
  };

  const handleConfirmAddFurigana = () => {
    if (!rubyPrompt) return;
    const base = rubyPrompt.selectedText.trim();
    const reading = rubyPrompt.reading.trim();
    if (!base || !reading) {
      setRubyPrompt(null);
      return;
    }

    let inserted: string;
    if (rawHtmlMode) {
      inserted = `<ruby>${base}<rt>${reading}</rt></ruby>`;
    } else {
      const pureKanji = /^[\u4E00-\u9FFF\u3400-\u4DBF々ヶ〆]+$/.test(base);
      inserted = pureKanji ? `${base}[${reading}]` : `{${base}|${reading}}`;
    }

    const nextText =
      displayText.slice(0, rubyPrompt.start) + inserted + displayText.slice(rubyPrompt.end);
    handleTextChange(nextText);
    setRubyPrompt(null);
  };

  const handleStripAllFurigana = () => {
    onChange(stripFuriganaFromHtml(value || ''));
  };

  return (
    <div className="space-y-2">
      {/* Label + Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{label}</label>
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={handleToggleUnderline}
            title="Bôi đen từ rồi nhấn để gạch chân (<u>)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400 hover:text-emerald-700 cursor-pointer transition-colors"
          >
            <Underline className="w-3 h-3" /> Gạch chân
          </button>
          <button
            type="button"
            onClick={handleOpenAddFurigana}
            title="Bôi đen chữ Hán rồi nhấn để gắn phiên âm Furigana"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer transition-colors"
          >
            <Sparkles className="w-3 h-3 text-indigo-500" /> + Furigana
          </button>
          {furiganaTokens.length > 0 && (
            <button
              type="button"
              onClick={handleStripAllFurigana}
              title="Bỏ toàn bộ phiên âm Furigana, giữ lại chữ Hán và gạch chân"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:border-amber-400 hover:text-amber-700 cursor-pointer transition-colors"
            >
              <Eraser className="w-3 h-3" /> Bỏ phiên âm
            </button>
          )}
          <button
            type="button"
            onClick={() => setRawHtmlMode(v => !v)}
            title={rawHtmlMode ? 'Chuyển sang chế độ ký hiệu gọn dễ sửa' : 'Xem/sửa mã HTML gốc'}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
              rawHtmlMode
                ? 'bg-slate-800 text-white border-slate-800 dark:bg-emerald-600 dark:border-emerald-600'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-500 hover:text-slate-800'
            }`}
          >
            <Code2 className="w-3 h-3" /> {rawHtmlMode ? 'HTML' : 'Dễ đọc'}
          </button>
        </div>
      </div>

      {/* Live Visual Preview Box (hiện đúng như học viên thấy) */}
      {!compact && (value || '').trim().length > 0 && (
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-1">
            <Eye className="w-3 h-3 text-emerald-600" />
            Xem trước hiển thị thực tế
          </div>
          <div
            className="kizuna-passage-html text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-loose font-jp-serif whitespace-pre-wrap"
            dangerouslySetInnerHTML={{ __html: value }}
          />
        </div>
      )}

      {/* Inline Add-Furigana Popover Bar */}
      {rubyPrompt && (
        <div className="p-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-indigo-800 dark:text-indigo-200 shrink-0">Chữ Hán:</span>
          <input
            type="text"
            value={rubyPrompt.selectedText}
            onChange={e => setRubyPrompt(prev => (prev ? { ...prev, selectedText: e.target.value } : null))}
            className="w-24 px-2 py-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs font-bold"
          />
          <span className="font-bold text-indigo-800 dark:text-indigo-200 shrink-0">Cách đọc:</span>
          <input
            type="text"
            autoFocus
            placeholder="VD: そつぎょう"
            value={rubyPrompt.reading}
            onChange={e => setRubyPrompt(prev => (prev ? { ...prev, reading: e.target.value } : null))}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleConfirmAddFurigana();
              } else if (e.key === 'Escape') {
                setRubyPrompt(null);
              }
            }}
            className="flex-1 min-w-[120px] px-2 py-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs"
          />
          <button
            type="button"
            onClick={handleConfirmAddFurigana}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
          >
            <Check className="w-3 h-3" /> Áp dụng
          </button>
          <button
            type="button"
            onClick={() => setRubyPrompt(null)}
            className="inline-flex items-center p-1 rounded-lg text-slate-500 hover:bg-white/70 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Textarea */}
      <textarea
        ref={textareaRef}
        rows={rows}
        value={displayText}
        onChange={e => handleTextChange(e.target.value)}
        placeholder={
          placeholder ||
          'Nhập câu tiếng Nhật... Gõ 漢字[かんじ] để gắn Furigana và __từ__ để gạch chân.'
        }
        className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-[13px] leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
      />

      {!rawHtmlMode && (
        <div className="text-[10px] text-slate-400">
          Mẹo nhập nhanh: gõ <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">卒業[そつぎょう]</code> cho Furigana, <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">__父母__</code> để gạch chân, hoặc bôi đen chữ rồi bấm nút trên thanh công cụ.
        </div>
      )}

      {/* Interactive Furigana Chips (sửa/xóa từng phiên âm 1 chạm) */}
      {!compact && furiganaTokens.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-bold text-slate-400 mr-0.5">Phiên âm nhanh:</span>
          {furiganaTokens.map(tok => {
            const isEditing = editingChipIdx === tok.index;
            if (isEditing) {
              return (
                <span
                  key={`${tok.index}_${tok.base}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-300 dark:border-indigo-700 text-[11px]"
                >
                  <strong className="text-slate-900 dark:text-white">{tok.base}</strong>
                  <input
                    type="text"
                    autoFocus
                    value={editingChipReading}
                    onChange={e => setEditingChipReading(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        onChange(updateNthFuriganaInHtml(value || '', tok.index, editingChipReading));
                        setEditingChipIdx(null);
                      } else if (e.key === 'Escape') {
                        setEditingChipIdx(null);
                      }
                    }}
                    className="w-20 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onChange(updateNthFuriganaInHtml(value || '', tok.index, editingChipReading));
                      setEditingChipIdx(null);
                    }}
                    className="text-emerald-600 hover:text-emerald-700 cursor-pointer"
                    title="Lưu cách đọc"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingChipIdx(null)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            }

            return (
              <span
                key={`${tok.index}_${tok.base}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200"
              >
                <button
                  type="button"
                  onClick={() => {
                    setEditingChipIdx(tok.index);
                    setEditingChipReading(tok.reading);
                  }}
                  title="Nhấn để sửa cách đọc Furigana"
                  className="hover:text-indigo-600 cursor-pointer font-semibold"
                >
                  {tok.base} <span className="text-slate-500 dark:text-slate-400">({tok.reading})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange(updateNthFuriganaInHtml(value || '', tok.index, ''))}
                  title={`Bỏ Furigana của「${tok.base}」`}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};

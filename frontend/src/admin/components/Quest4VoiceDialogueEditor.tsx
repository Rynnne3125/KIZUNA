import React, { useEffect, useState } from 'react';
import { Lock, Pencil, Play, Plus, RefreshCw, Save, Trash2, Unlock, Volume2, X } from 'lucide-react';
import {
  adminPracticeService,
  type SampleDialogueCacheDto,
  type SampleDialogueLineDto
} from '../services/adminPracticeService';
import { soundService } from '../../user/services/soundService';

const EMPTY_LINE = (speaker: 'female' | 'male'): SampleDialogueLineDto => ({
  speaker,
  speakerName: speaker === 'male' ? 'Haruto (陽翔)' : 'Aoi (葵)',
  textJp: '',
  readingJp: '',
  meaningVi: '',
  focusTag: ''
});

interface Quest4VoiceDialogueEditorProps {
  milestoneId: string;
}

export const Quest4VoiceDialogueEditor: React.FC<Quest4VoiceDialogueEditorProps> = ({ milestoneId }) => {
  const [items, setItems] = useState<SampleDialogueCacheDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const [editingItem, setEditingItem] = useState<SampleDialogueCacheDto | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [scenarioTitle, setScenarioTitle] = useState('');
  const [scenarioSummaryVi, setScenarioSummaryVi] = useState('');
  const [lockedByAdmin, setLockedByAdmin] = useState(true);
  const [lines, setLines] = useState<SampleDialogueLineDto[]>([EMPTY_LINE('male'), EMPTY_LINE('female')]);

  const load = async () => {
    if (!milestoneId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await adminPracticeService.listSampleDialogues('', milestoneId, true, true);
      setItems(data);
    } catch (err: any) {
      setError(err?.message || 'Không tải được hội thoại mẫu VOICEVOX của cột mốc này.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [milestoneId]); // eslint-disable-line react-hooks/exhaustive-deps

  const openCreate = () => {
    setIsCreating(true);
    setEditingItem(null);
    setScenarioTitle(`Tình huống ${items.length + 1}`);
    setScenarioSummaryVi('');
    setLockedByAdmin(true);
    setLines([EMPTY_LINE('male'), EMPTY_LINE('female')]);
    setNotice(null);
    setError(null);
  };

  const openEdit = (item: SampleDialogueCacheDto) => {
    setIsCreating(false);
    setEditingItem(item);
    setScenarioTitle(item.scenarioTitle);
    setScenarioSummaryVi(item.scenarioSummaryVi);
    setLockedByAdmin(item.coachMode === 'CURATED_TEMPLATE' ? true : item.lockedByAdmin);
    setLines(item.lines.map(l => ({ ...l })));
    setNotice(null);
    setError(null);
  };

  const closeForm = () => {
    setIsCreating(false);
    setEditingItem(null);
  };

  const updateLine = (idx: number, patch: Partial<SampleDialogueLineDto>) => {
    setLines(prev =>
      prev.map((ln, i) => {
        if (i !== idx) return ln;
        const next = { ...ln, ...patch };
        if (patch.speaker) {
          next.speakerName = patch.speaker === 'male' ? 'Haruto (陽翔)' : 'Aoi (葵)';
        }
        return next;
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const cleanedLines = lines.filter(l => l.textJp.trim() && l.meaningVi.trim());
    if (cleanedLines.length < 2) {
      setError('Cần ít nhất 2 câu hội thoại đủ tiếng Nhật và nghĩa tiếng Việt.');
      return;
    }
    const payload = {
      milestoneId,
      scenarioTitle: scenarioTitle.trim(),
      scenarioSummaryVi: scenarioSummaryVi.trim(),
      lines: cleanedLines,
      lockedByAdmin
    };
    try {
      const isCuratedTemplate = editingItem?.coachMode === 'CURATED_TEMPLATE' || editingItem?.id.startsWith('curated__');
      if (editingItem && !isCuratedTemplate) {
        await adminPracticeService.updateSampleDialogue(editingItem.id, payload);
        setNotice('Đã cập nhật hội thoại mẫu VOICEVOX của cột mốc.');
      } else {
        await adminPracticeService.createSampleDialogue(payload);
        setNotice('Đã lưu hội thoại mẫu vào Firestore & khóa cache để tiết kiệm quota AI.');
      }
      closeForm();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Lưu hội thoại thất bại.');
    }
  };

  const handleDelete = async (item: SampleDialogueCacheDto) => {
    if (item.coachMode === 'CURATED_TEMPLATE' || item.id.startsWith('curated__')) return;
    if (!window.confirm('Xóa bản hội thoại mẫu này khỏi Firestore?')) return;
    try {
      await adminPracticeService.deleteSampleDialogue(item.id);
      setNotice('Đã xóa bản cache hội thoại.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Không xóa được.');
    }
  };

  const playLine = (text: string, speaker: 'female' | 'male') => {
    if (!text.trim()) return;
    void soundService.speakJapanese(text, 0.95, speaker);
  };

  const playFullDialogue = async (item: SampleDialogueCacheDto) => {
    if (playingId) return;
    setPlayingId(item.id);
    try {
      for (const ln of item.lines) {
        if (!ln.textJp.trim()) continue;
        await soundService.speakJapanese(ln.textJp, 0.95, ln.speaker === 'male' ? 'male' : 'female');
      }
    } finally {
      setPlayingId(null);
    }
  };

  return (
    <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/15 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-extrabold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
            <Volume2 className="w-4 h-4" />
            <span>Hội thoại mẫu VOICEVOX — Aoi & Haruto ({items.length} bộ cho cột mốc này)</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Liệt kê toàn bộ hội thoại đã lưu Firestore và mẫu gợi ý của cột mốc <b>{milestoneId}</b>. Bấm nghe thử trực tiếp bằng giọng VOICEVOX nữ (Aoi) / nam (Haruto).
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void load()}
            className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> Tải lại
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Tạo hội thoại mới
          </button>
        </div>
      </div>

      {notice && <div className="p-2 rounded-lg bg-emerald-100/70 border border-emerald-300 text-emerald-900 text-[11px] font-semibold">{notice}</div>}
      {error && <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">{error}</div>}

      {(isCreating || editingItem) && (
        <form onSubmit={handleSave} className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900 dark:text-white">
              {editingItem?.coachMode === 'CURATED_TEMPLATE'
                ? 'Tùy chỉnh & lưu mẫu gợi ý vào Firestore'
                : editingItem
                  ? 'Chỉnh sửa hội thoại mẫu'
                  : 'Tạo hội thoại mẫu mới'}
            </span>
            <button type="button" onClick={closeForm} className="text-slate-500 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              required
              value={scenarioTitle}
              onChange={e => setScenarioTitle(e.target.value)}
              placeholder="Tên tình huống (vd: Làm quen ở văn phòng)"
              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={lockedByAdmin} onChange={e => setLockedByAdmin(e.target.checked)} />
              Khóa bản này (không gọi lại Gemini API)
            </label>
          </div>
          <input
            required
            value={scenarioSummaryVi}
            onChange={e => setScenarioSummaryVi(e.target.value)}
            placeholder="Tóm tắt mạch truyện 1 câu (tiếng Việt)"
            className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {lines.map((ln, idx) => (
              <div key={idx} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center text-[11px]">
                <select
                  value={ln.speaker}
                  onChange={e => updateLine(idx, { speaker: e.target.value as 'female' | 'male' })}
                  className="sm:col-span-2 h-7 px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="male">Haruto</option>
                  <option value="female">Aoi</option>
                </select>
                <input
                  value={ln.textJp}
                  onChange={e => updateLine(idx, { textJp: e.target.value })}
                  placeholder="Câu tiếng Nhật"
                  className="sm:col-span-3 h-7 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-jp-sans"
                />
                <input
                  value={ln.readingJp}
                  onChange={e => updateLine(idx, { readingJp: e.target.value })}
                  placeholder="Hiragana"
                  className="sm:col-span-2 h-7 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  value={ln.meaningVi}
                  onChange={e => updateLine(idx, { meaningVi: e.target.value })}
                  placeholder="Dịch VI"
                  className="sm:col-span-3 h-7 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <div className="sm:col-span-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => playLine(ln.textJp, ln.speaker)}
                    title="Nghe thử VOICEVOX"
                    className="p-1 rounded bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  {lines.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setLines(prev => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={lines.length >= 10}
              onClick={() => setLines(prev => [...prev, EMPTY_LINE(prev.length % 2 === 0 ? 'male' : 'female')])}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-bold cursor-pointer disabled:opacity-40"
            >
              + Thêm lượt thoại
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Lưu Firestore
            </button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <div className="p-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
          Chưa có hội thoại nào cho cột mốc này.
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {items.map(item => {
            const isTemplate = item.coachMode === 'CURATED_TEMPLATE' || item.id.startsWith('curated__');
            return (
              <div key={item.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-extrabold text-slate-900 dark:text-white">{item.scenarioTitle}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                        isTemplate
                          ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          : item.lockedByAdmin
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}>
                        {isTemplate ? 'MẪU GỢI Ý' : item.lockedByAdmin ? <><Lock className="w-2.5 h-2.5" /> ĐÃ KHÓA</> : <><Unlock className="w-2.5 h-2.5" /> CACHE AI</>}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.scenarioSummaryVi} · {item.lines.length} câu</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(playingId)}
                      onClick={() => void playFullDialogue(item)}
                      className="px-2 py-1 rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" /> {playingId === item.id ? 'Đang phát...' : 'Nghe'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" /> {isTemplate ? 'Sửa & Lưu' : 'Sửa'}
                    </button>
                    {!isTemplate && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="p-1 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"
                        title="Xóa"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="space-y-1 pl-2 border-l-2 border-emerald-200 dark:border-emerald-900">
                  {item.lines.slice(0, 3).map((ln, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="truncate">
                        <span className={`font-bold mr-1 ${ln.speaker === 'male' ? 'text-sky-600' : 'text-rose-600'}`}>
                          {ln.speaker === 'male' ? 'Haruto:' : 'Aoi:'}
                        </span>
                        <span className="font-jp-sans text-slate-800 dark:text-slate-200">{ln.textJp}</span>
                        <span className="text-slate-400 ml-1.5">— {ln.meaningVi}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => playLine(ln.textJp, ln.speaker)}
                        className="text-teal-600 shrink-0 cursor-pointer"
                        title="Nghe câu này"
                      >
                        <Volume2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {item.lines.length > 3 && (
                    <div className="text-[10px] text-slate-400 italic">+{item.lines.length - 3} lượt thoại khác (bấm Sửa để xem toàn bộ)</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

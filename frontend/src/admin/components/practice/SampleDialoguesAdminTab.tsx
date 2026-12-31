import React, { useEffect, useState } from 'react';
import { Lock, Pencil, Plus, RefreshCw, Save, Trash2, Unlock, X } from 'lucide-react';
import {
  adminPracticeService,
  type SampleDialogueCacheDto,
  type SampleDialogueLineDto
} from '../../services/adminPracticeService';

const EMPTY_LINE = (speaker: 'female' | 'male'): SampleDialogueLineDto => ({
  speaker,
  speakerName: speaker === 'male' ? 'Haruto (陽翔)' : 'Aoi (葵)',
  textJp: '',
  readingJp: '',
  meaningVi: '',
  focusTag: ''
});

export const SampleDialoguesAdminTab: React.FC = () => {
  const [items, setItems] = useState<SampleDialogueCacheDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [milestoneId, setMilestoneId] = useState('ms_minna_b01');
  const [scenarioTitle, setScenarioTitle] = useState('');
  const [scenarioSummaryVi, setScenarioSummaryVi] = useState('');
  const [lockedByAdmin, setLockedByAdmin] = useState(true);
  const [lines, setLines] = useState<SampleDialogueLineDto[]>([EMPTY_LINE('male'), EMPTY_LINE('female')]);

  const load = async (q = search) => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminPracticeService.listSampleDialogues(q);
      setItems(data);
    } catch (e: any) {
      setError(e?.message || 'Không tải được danh sách hội thoại mẫu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load('');
  }, []);

  const openCreate = () => {
    setIsCreating(true);
    setEditingId(null);
    setMilestoneId('ms_minna_b01');
    setScenarioTitle('');
    setScenarioSummaryVi('');
    setLockedByAdmin(true);
    setLines([EMPTY_LINE('male'), EMPTY_LINE('female')]);
    setNotice(null);
    setError(null);
  };

  const openEdit = (item: SampleDialogueCacheDto) => {
    setIsCreating(false);
    setEditingId(item.id);
    setMilestoneId(item.milestoneId);
    setScenarioTitle(item.scenarioTitle);
    setScenarioSummaryVi(item.scenarioSummaryVi);
    setLockedByAdmin(item.lockedByAdmin);
    setLines(item.lines.map(l => ({ ...l })));
    setNotice(null);
    setError(null);
  };

  const closeForm = () => {
    setIsCreating(false);
    setEditingId(null);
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
    setError(null);
    setNotice(null);
    const cleanedLines = lines.filter(l => l.textJp.trim() && l.meaningVi.trim());
    if (cleanedLines.length < 2) {
      setError('Cần ít nhất 2 câu hội thoại có đủ nội dung tiếng Nhật và nghĩa tiếng Việt.');
      return;
    }
    try {
      const payload = { milestoneId, scenarioTitle, scenarioSummaryVi, lines: cleanedLines, lockedByAdmin };
      if (editingId) {
        await adminPracticeService.updateSampleDialogue(editingId, payload);
        setNotice('Đã cập nhật hội thoại mẫu và đồng bộ ngay vào cache Firestore.');
      } else {
        await adminPracticeService.createSampleDialogue(payload);
        setNotice('Đã tạo hội thoại mẫu mới (đã khóa cache để tiết kiệm quota Gemini).');
      }
      closeForm();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Không lưu được hội thoại mẫu.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Xóa bản cache hội thoại mẫu này? Lần mở sau sẽ sinh mới lại bằng AI (nếu bật).')) return;
    try {
      await adminPracticeService.deleteSampleDialogue(id);
      setNotice('Đã xóa cache hội thoại mẫu.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Không xóa được.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm theo milestoneId hoặc tiêu đề tình huống..."
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => void load(search)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Tải
          </button>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tạo hội thoại mẫu mới
        </button>
      </div>

      {notice && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{notice}</div>}
      {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}

      {(isCreating || editingId) && (
        <form onSubmit={handleSave} className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
              {editingId ? 'Chỉnh sửa hội thoại mẫu' : 'Tạo hội thoại mẫu Aoi ↔ Haruto'}
            </h4>
            <button type="button" onClick={closeForm} className="text-slate-500 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              required
              value={milestoneId}
              onChange={e => setMilestoneId(e.target.value)}
              placeholder="Milestone ID (vd: ms_minna_b01)"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
            <input
              required
              value={scenarioTitle}
              onChange={e => setScenarioTitle(e.target.value)}
              placeholder="Tiêu đề tình huống"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>
          <input
            required
            value={scenarioSummaryVi}
            onChange={e => setScenarioSummaryVi(e.target.value)}
            placeholder="Tóm tắt mạch truyện 1 câu (tiếng Việt)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
          />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={lockedByAdmin} onChange={e => setLockedByAdmin(e.target.checked)} />
            Khóa bản này (không gọi lại Gemini API để tiết kiệm quota)
          </label>

          <div className="space-y-2">
            {lines.map((ln, idx) => (
              <div key={idx} className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                <select
                  value={ln.speaker}
                  onChange={e => updateLine(idx, { speaker: e.target.value as 'female' | 'male' })}
                  className="md:col-span-2 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="male">Haruto (Nam)</option>
                  <option value="female">Aoi (Nữ)</option>
                </select>
                <input
                  value={ln.textJp}
                  onChange={e => updateLine(idx, { textJp: e.target.value })}
                  placeholder="Câu tiếng Nhật"
                  className="md:col-span-3 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  value={ln.readingJp}
                  onChange={e => updateLine(idx, { readingJp: e.target.value })}
                  placeholder="Cách đọc Hiragana"
                  className="md:col-span-2 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs"
                />
                <input
                  value={ln.meaningVi}
                  onChange={e => updateLine(idx, { meaningVi: e.target.value })}
                  placeholder="Dịch tiếng Việt"
                  className="md:col-span-3 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs"
                />
                <div className="md:col-span-2 flex items-center gap-1">
                  <input
                    value={ln.focusTag}
                    onChange={e => updateLine(idx, { focusTag: e.target.value })}
                    placeholder="Nhãn"
                    className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  {lines.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setLines(prev => prev.filter((_, i) => i !== idx))}
                      className="text-rose-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={lines.length >= 10}
              onClick={() => setLines(prev => [...prev, EMPTY_LINE(prev.length % 2 === 0 ? 'male' : 'female')])}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              + Thêm câu
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Lưu cache Firestore
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {items.length === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500">
            Chưa có bản ghi trong `sample_dialogue_cache`. Hội thoại sẽ tự được lưu sau lần đầu Gemini tạo hoặc khi Admin bấm Tạo mới.
          </div>
        ) : (
          items.map(item => (
            <div key={item.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {item.milestoneId}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">{item.scenarioTitle}</h4>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                      item.lockedByAdmin ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {item.lockedByAdmin ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      {item.coachMode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.scenarioSummaryVi} • {item.lines.length} câu</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => openEdit(item)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Pencil className="w-3.5 h-3.5" /> Sửa
                  </button>
                  <button type="button" onClick={() => void handleDelete(item.id)} className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-rose-50">
                    <Trash2 className="w-3.5 h-3.5" /> Xóa
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

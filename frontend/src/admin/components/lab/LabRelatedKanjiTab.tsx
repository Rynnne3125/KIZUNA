import React, { useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { adminLabService, type LabItemRecord } from '../../services/adminLabService';

export const LabRelatedKanjiTab: React.FC = () => {
  const [items, setItems] = useState<LabItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [kanji, setKanji] = useState('');
  const [sinoVi, setSinoVi] = useState('');
  const [meaningVi, setMeaningVi] = useState('');
  const [level, setLevel] = useState('N5');
  const [relatedWordsText, setRelatedWordsText] = useState('');
  const [relationNoteVi, setRelationNoteVi] = useState('');
  const [priorityBoost, setPriorityBoost] = useState(15);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminLabService.listByKind('RELATED_KANJI'));
    } catch (e: any) {
      setError(e?.message || 'Không tải được danh sách Kanji liên quan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setKanji('');
    setSinoVi('');
    setMeaningVi('');
    setLevel('N5');
    setRelatedWordsText('');
    setRelationNoteVi('');
    setPriorityBoost(15);
  };

  const startEdit = (item: LabItemRecord) => {
    setEditingId(item.id);
    setKanji(item.kanji || '');
    setSinoVi(item.sinoVi || '');
    setMeaningVi(item.meaningVi || '');
    setLevel(item.level || 'N5');
    setRelatedWordsText((item.relatedWords || []).join(', '));
    setRelationNoteVi(item.relationNoteVi || '');
    setPriorityBoost(Number(item.priorityBoost ?? 0));
    setNotice(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const payload = {
      kind: 'RELATED_KANJI' as const,
      kanji: kanji.trim(),
      sinoVi: sinoVi.trim(),
      meaningVi: meaningVi.trim(),
      level,
      relatedWords: relatedWordsText.split(',').map(s => s.trim()).filter(Boolean),
      relationNoteVi: relationNoteVi.trim(),
      priorityBoost: Math.max(0, Math.min(100, Number(priorityBoost) || 0))
    };
    try {
      if (editingId) {
        await adminLabService.update(editingId, payload);
        setNotice('Đã cập nhật liên kết Kanji và đồng bộ điểm ưu tiên trong Sơ đồ học viên.');
      } else {
        await adminLabService.create(payload);
        setNotice('Đã thêm liên kết Kanji mới (không ghi đè giáo trình gốc).');
      }
      resetForm();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Lưu thất bại.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Xóa mục ưu tiên Kanji liên quan này?')) return;
    try {
      await adminLabService.remove(id);
      setItems(prev => prev.filter(i => i.id !== id));
      if (editingId === id) resetForm();
    } catch (err: any) {
      setError(err?.message || 'Không xóa được mục này.');
    }
  };

  const filtered = items.filter(i => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${i.kanji || ''} ${i.sinoVi || ''} ${i.meaningVi || ''} ${(i.relatedWords || []).join(' ')}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-500 dark:text-slate-400">
          Ghim chữ Hán trọng tâm, ghi chú liên kết và điểm ưu tiên cho <b>Sơ đồ Kanji liên quan</b> (dữ liệu gốc vẫn tách biệt an toàn).
        </p>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm chữ Hán, âm Hán Việt..."
            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          <button type="button" onClick={() => void load()} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 font-bold cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Tải
          </button>
        </div>
      </div>

      {notice && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{notice}</div>}
      {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">{error}</div>}

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
            {editingId ? 'Sửa liên kết Kanji' : 'Thêm liên kết Kanji ưu tiên'}
          </h4>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-slate-500 inline-flex items-center gap-1 font-bold cursor-pointer">
              <X className="w-3.5 h-3.5" /> Hủy sửa
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input value={kanji} onChange={e => setKanji(e.target.value)} required placeholder="Chữ Kanji (vd: 学)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-serif" />
          <input value={sinoVi} onChange={e => setSinoVi(e.target.value)} placeholder="Âm Hán–Việt (vd: HỌC)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <input value={meaningVi} onChange={e => setMeaningVi(e.target.value)} required placeholder="Nghĩa tiếng Việt" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <select value={level} onChange={e => setLevel(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            {['N5', 'N4', 'N3', 'N2', 'N1'].map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <input value={relatedWordsText} onChange={e => setRelatedWordsText(e.target.value)} placeholder="Từ vựng liên quan (cách nhau dấu phẩy: 学生, 学校, 大学)" className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-sans" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 shrink-0">Điểm ưu tiên</span>
            <input type="number" min={0} max={100} value={priorityBoost} onChange={e => setPriorityBoost(Number(e.target.value))} className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
          <input value={relationNoteVi} onChange={e => setRelationNoteVi(e.target.value)} placeholder="Ghi chú hiển thị cho học viên trong Sơ đồ..." className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {editingId ? 'Lưu cập nhật' : 'Thêm Kanji liên quan'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map(item => (
          <div key={item.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="w-8 h-8 rounded-lg bg-rose-600 text-white font-black text-lg flex items-center justify-center font-jp-serif shrink-0">
                  {item.kanji}
                </span>
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">{item.sinoVi || item.meaningVi} · {item.level}</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                  +{item.priorityBoost ?? 0} ưu tiên
                </span>
              </div>
              <div className="text-slate-600 dark:text-slate-300">Nghĩa: <b>{item.meaningVi}</b></div>
              {item.relatedWords && item.relatedWords.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {item.relatedWords.map(w => (
                    <span key={w} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-jp-sans text-[11px]">{w}</span>
                  ))}
                </div>
              )}
              {item.relationNoteVi && <div className="text-[11px] text-slate-500 italic">{item.relationNoteVi}</div>}
            </div>
            <div className="flex gap-1 shrink-0">
              <button type="button" onClick={() => startEdit(item)} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer" title="Chỉnh sửa">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => void handleDelete(item.id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer" title="Xóa">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

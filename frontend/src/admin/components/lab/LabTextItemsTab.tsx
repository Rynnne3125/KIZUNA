import React, { useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { adminLabService, type LabItemRecord } from '../../services/adminLabService';

interface LabTextItemsTabProps {
  kind: 'FALSE_FRIEND' | 'READING_SAMPLE';
}

export const LabTextItemsTab: React.FC<LabTextItemsTabProps> = ({ kind }) => {
  const [items, setItems] = useState<LabItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [level, setLevel] = useState('N5');
  const [word, setWord] = useState('');
  const [reading, setReading] = useState('');
  const [sinoVi, setSinoVi] = useState('');
  const [trap, setTrap] = useState('');
  const [trueMeaning, setTrueMeaning] = useState('');
  const [exampleJp, setExampleJp] = useState('');
  const [exampleVi, setExampleVi] = useState('');
  const [tipVi, setTipVi] = useState('');
  const [sampleTitle, setSampleTitle] = useState('');
  const [sampleText, setSampleText] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminLabService.listByKind(kind));
    } catch (e: any) {
      setError(e?.message || 'Không tải được dữ liệu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    resetForm();
    void load();
  }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetForm = () => {
    setEditingId(null);
    setLevel('N5');
    setWord('');
    setReading('');
    setSinoVi('');
    setTrap('');
    setTrueMeaning('');
    setExampleJp('');
    setExampleVi('');
    setTipVi('');
    setSampleTitle('');
    setSampleText('');
  };

  const startEdit = (item: LabItemRecord) => {
    setEditingId(item.id);
    setLevel(item.level || 'N5');
    setWord(item.word || '');
    setReading(item.reading || '');
    setSinoVi(item.sinoVi || '');
    setTrap(item.vietnameseTrap || '');
    setTrueMeaning(item.trueMeaningVi || '');
    setExampleJp(item.exampleJp || '');
    setExampleVi(item.exampleVi || '');
    setTipVi(item.tipVi || '');
    setSampleTitle(item.title || '');
    setSampleText(item.text || '');
    setNotice(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const body = kind === 'FALSE_FRIEND'
      ? {
          kind,
          level,
          word: word.trim(),
          reading: reading.trim(),
          sinoVi: sinoVi.trim(),
          vietnameseTrap: trap.trim(),
          trueMeaningVi: trueMeaning.trim(),
          exampleJp: exampleJp.trim(),
          exampleVi: exampleVi.trim(),
          tipVi: tipVi.trim()
        }
      : { kind, level, title: sampleTitle.trim(), text: sampleText.trim() };

    try {
      if (editingId) {
        await adminLabService.update(editingId, body);
        setNotice('Đã cập nhật mục nội dung.');
      } else {
        await adminLabService.create(body);
        setNotice('Đã thêm mục nội dung mới.');
      }
      resetForm();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Lưu thất bại.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Xóa mục nội dung này?')) return;
    try {
      await adminLabService.remove(id);
      setItems(prev => prev.filter(i => i.id !== id));
      if (editingId === id) resetForm();
    } catch (err: any) {
      setError(err?.message || 'Không xóa được.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-500 dark:text-slate-400">
          {kind === 'FALSE_FRIEND'
            ? 'Danh sách từ dễ nhầm Hán–Việt hiển thị trong mục Bẫy nghĩa.'
            : 'Văn bản mẫu tiếng Nhật thực tế (thực đơn, biển báo, nhãn hộp) cho mục Đọc thực tế.'}
        </p>
        <button type="button" onClick={() => void load()} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 font-bold cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Tải
        </button>
      </div>

      {notice && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{notice}</div>}
      {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">{error}</div>}

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
            {editingId ? 'Chỉnh sửa nội dung' : 'Thêm nội dung mới'}
          </h4>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-slate-500 inline-flex items-center gap-1 font-bold cursor-pointer">
              <X className="w-3.5 h-3.5" /> Hủy sửa
            </button>
          )}
        </div>
        {kind === 'FALSE_FRIEND' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input value={word} onChange={e => setWord(e.target.value)} placeholder="Từ Nhật (vd: 手紙) *" required className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-serif" />
            <input value={reading} onChange={e => setReading(e.target.value)} placeholder="Cách đọc (vd: てがみ)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={sinoVi} onChange={e => setSinoVi(e.target.value)} placeholder="Âm Hán–Việt (vd: THỦ CHỈ)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={trap} onChange={e => setTrap(e.target.value)} placeholder="Nghĩa dễ hiểu nhầm *" required className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={trueMeaning} onChange={e => setTrueMeaning(e.target.value)} placeholder="Nghĩa đúng tiếng Nhật *" required className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={level} onChange={e => setLevel(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {['N5', 'N4', 'N3', 'N2'].map(l => <option key={l} value={l}>{l}</option>)}
            </select>
            <input value={exampleJp} onChange={e => setExampleJp(e.target.value)} placeholder="Câu ví dụ tiếng Nhật" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-sans" />
            <input value={exampleVi} onChange={e => setExampleVi(e.target.value)} placeholder="Nghĩa ví dụ" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={tipVi} onChange={e => setTipVi(e.target.value)} placeholder="Mẹo nhớ ngắn gọn" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input value={sampleTitle} onChange={e => setSampleTitle(e.target.value)} placeholder="Tên mẫu (vd: Menu quán mì) *" required className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={level} onChange={e => setLevel(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {['N5', 'N4', 'N3', 'N2'].map(l => <option key={l} value={l}>{l}</option>)}
            </select>
            <textarea rows={2} value={sampleText} onChange={e => setSampleText(e.target.value)} placeholder="Đoạn chữ Nhật mẫu *" required className="sm:col-span-4 p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-sans" />
          </div>
        )}
        <div className="flex justify-end">
          <button type="submit" className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
            {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {editingId ? 'Lưu cập nhật' : 'Thêm nội dung'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map(i => (
          <div key={i.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              {kind === 'FALSE_FRIEND' ? (
                <>
                  <div className="font-black text-sm font-jp-serif">{i.word} ({i.reading}) · {i.level}</div>
                  <div className="text-slate-500">Nhầm: {i.vietnameseTrap} → Đúng: <b className="text-slate-800 dark:text-slate-200">{i.trueMeaningVi}</b></div>
                  {i.tipVi && <div className="text-[11px] text-slate-400 italic mt-0.5">{i.tipVi}</div>}
                </>
              ) : (
                <>
                  <div className="font-extrabold text-sm">{i.title} · {i.level}</div>
                  <div className="text-slate-500 mt-0.5 font-jp-sans">{i.text}</div>
                </>
              )}
            </div>
            <div className="flex gap-1 shrink-0">
              <button type="button" onClick={() => startEdit(i)} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer" title="Chỉnh sửa">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => void handleDelete(i.id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer" title="Xóa">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

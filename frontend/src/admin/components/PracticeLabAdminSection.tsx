import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2, BookOpenCheck } from 'lucide-react';
import { authService } from '../../user/services/authService';

interface LabContentItem {
  id: string;
  kind: 'FALSE_FRIEND' | 'READING_SAMPLE';
  word?: string;
  reading?: string;
  sinoVi?: string;
  vietnameseTrap?: string;
  trueMeaningVi?: string;
  exampleJp?: string;
  exampleVi?: string;
  tipVi?: string;
  title?: string;
  text?: string;
  level?: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const PracticeLabAdminSection: React.FC = () => {
  const [kindTab, setKindTab] = useState<'FALSE_FRIEND' | 'READING_SAMPLE'>('FALSE_FRIEND');
  const [items, setItems] = useState<LabContentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Form states
  const [level, setLevel] = useState('N5');
  const [word, setWord] = useState('');
  const [reading, setReading] = useState('');
  const [sinoVi, setSinoVi] = useState('');
  const [trap, setTrap] = useState('');
  const [trueMeaning, setTrueMeaning] = useState('');
  const [tipVi, setTipVi] = useState('');
  const [sampleTitle, setSampleTitle] = useState('');
  const [sampleText, setSampleText] = useState('');

  const headers = (): HeadersInit => {
    const jwt = authService.getBackendJwt();
    return {
      'Content-Type': 'application/json',
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {})
    };
  };

  const load = async (targetKind = kindTab) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/lab/content?kind=${targetKind}`, {
        headers: headers()
      });
      if (res.ok) {
        const env = await res.json();
        setItems(Array.isArray(env?.data) ? env.data : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(kindTab);
  }, [kindTab]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const body = kindTab === 'FALSE_FRIEND'
      ? { kind: kindTab, level, word, reading, sinoVi, vietnameseTrap: trap, trueMeaningVi: trueMeaning, tipVi }
      : { kind: kindTab, level, title: sampleTitle, text: sampleText };
    const res = await fetch(`${API_BASE_URL}/api/v1/admin/lab/content`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body)
    });
    if (res.ok) {
      setWord(''); setReading(''); setSinoVi(''); setTrap(''); setTrueMeaning(''); setTipVi('');
      setSampleTitle(''); setSampleText('');
      setNotice('Đã thêm mục nội dung mới cho học viên.');
      await load(kindTab);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`${API_BASE_URL}/api/v1/admin/lab/content/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: headers()
    });
    if (res.ok) {
      setItems(prev => prev.filter(i => i.id !== id));
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-emerald-600" />
            Quản Lý Góc Luyện Tập
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chỉnh sửa danh sách Từ dễ nhầm Hán–Việt và văn bản mẫu Đọc chữ Nhật thực tế. (Sơ đồ Kanji lấy trực tiếp từ kho 2.216 chữ & 12.071 từ vựng.)
          </p>
        </div>
        <button type="button" onClick={() => void load()} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700 gap-1">
        <button type="button" onClick={() => setKindTab('FALSE_FRIEND')} className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${kindTab === 'FALSE_FRIEND' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
          Từ dễ nhầm Hán–Việt
        </button>
        <button type="button" onClick={() => setKindTab('READING_SAMPLE')} className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${kindTab === 'READING_SAMPLE' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
          Văn bản mẫu đọc thực tế
        </button>
      </div>

      {notice && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">{notice}</div>}

      <form onSubmit={handleAdd} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
        {kindTab === 'FALSE_FRIEND' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input value={word} onChange={e => setWord(e.target.value)} placeholder="Từ Nhật (vd: 手紙)" required className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={reading} onChange={e => setReading(e.target.value)} placeholder="Cách đọc (vd: てがみ)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={sinoVi} onChange={e => setSinoVi(e.target.value)} placeholder="Âm Hán–Việt (vd: THỦ CHỈ)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={trap} onChange={e => setTrap(e.target.value)} placeholder="Nghĩa dễ hiểu nhầm" required className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={trueMeaning} onChange={e => setTrueMeaning(e.target.value)} placeholder="Nghĩa đúng tiếng Nhật" required className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={level} onChange={e => setLevel(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {['N5', 'N4', 'N3', 'N2'].map(l => <option key={l} value={l}>{l}</option>)}
            </select>
            <input value={tipVi} onChange={e => setTipVi(e.target.value)} placeholder="Mẹo nhớ ngắn gọn..." className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input value={sampleTitle} onChange={e => setSampleTitle(e.target.value)} placeholder="Tên mẫu (vd: Menu quán mì)" required className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <select value={level} onChange={e => setLevel(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              {['N5', 'N4', 'N3', 'N2'].map(l => <option key={l} value={l}>{l}</option>)}
            </select>
            <textarea rows={2} value={sampleText} onChange={e => setSampleText(e.target.value)} placeholder="Đoạn chữ Nhật mẫu..." required className="sm:col-span-4 p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          </div>
        )}
        <div className="flex justify-end">
          <button type="submit" className="h-9 px-4 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer">
            <Plus className="w-4 h-4" /> Thêm nội dung
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {items.map(i => (
          <div key={i.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-2">
            <div>
              {i.kind === 'FALSE_FRIEND' ? (
                <>
                  <div className="font-black text-sm">{i.word} ({i.reading}) · {i.level}</div>
                  <div className="text-slate-500">Nhầm: {i.vietnameseTrap} → Đúng: <b>{i.trueMeaningVi}</b></div>
                </>
              ) : (
                <>
                  <div className="font-extrabold text-sm">{i.title} · {i.level}</div>
                  <div className="text-slate-500 mt-0.5">{i.text}</div>
                </>
              )}
            </div>
            <button type="button" onClick={() => void handleDelete(i.id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer shrink-0">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Save, Trash2, Volume2, X } from 'lucide-react';
import { adminLabService, type LabItemRecord } from '../../services/adminLabService';
import { soundService } from '../../../user/services/soundService';

export const LabPitchAccentTab: React.FC = () => {
  const [items, setItems] = useState<LabItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [word, setWord] = useState('');
  const [reading, setReading] = useState('');
  const [meaningVi, setMeaningVi] = useState('');
  const [contrastWord, setContrastWord] = useState('');
  const [contrastMeaningVi, setContrastMeaningVi] = useState('');
  const [moraeText, setMoraeText] = useState('');
  const [pattern, setPattern] = useState<number[]>([]);
  const [patternLabel, setPatternLabel] = useState('H-L (Atamadaka)');
  const [level, setLevel] = useState('N5');
  const [vietnameseTrapVi, setVietnameseTrapVi] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminLabService.listByKind('PITCH_ACCENT'));
    } catch (e: any) {
      setError(e?.message || 'Không tải được dữ liệu luyện nhấn giọng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const parsedMorae = moraeText.split(/[,\s]+/).map(s => s.trim()).filter(Boolean);

  useEffect(() => {
    setPattern(prev => parsedMorae.map((_, i) => (i < prev.length ? prev[i] : i === 0 ? 0 : 1)));
  }, [moraeText]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetForm = () => {
    setEditingId(null);
    setWord('');
    setReading('');
    setMeaningVi('');
    setContrastWord('');
    setContrastMeaningVi('');
    setMoraeText('');
    setPattern([]);
    setPatternLabel('H-L (Atamadaka)');
    setLevel('N5');
    setVietnameseTrapVi('');
  };

  const startEdit = (item: LabItemRecord) => {
    setEditingId(item.id);
    setWord(item.word || '');
    setReading(item.reading || '');
    setMeaningVi(item.meaningVi || '');
    setContrastWord(item.contrastWord || '');
    setContrastMeaningVi(item.contrastMeaningVi || '');
    setMoraeText((item.morae || []).join(', '));
    setPattern((item.pattern || []).map(n => (Number(n) > 0 ? 1 : 0)));
    setPatternLabel(item.patternLabel || '');
    setLevel(item.level || 'N5');
    setVietnameseTrapVi(item.vietnameseTrapVi || '');
    setNotice(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    if (parsedMorae.length === 0) {
      setError('Vui lòng nhập ít nhất 1 mora (vd: は, し).');
      return;
    }
    const normPattern = parsedMorae.map((_, i) => (pattern[i] ? 1 : 0));
    const targetCurve = normPattern.map(p => (p === 1 ? 2.6 : -2.0));
    const payload = {
      kind: 'PITCH_ACCENT' as const,
      word: word.trim(),
      reading: reading.trim(),
      meaningVi: meaningVi.trim(),
      contrastWord: contrastWord.trim(),
      contrastMeaningVi: contrastMeaningVi.trim(),
      level,
      morae: parsedMorae,
      pattern: normPattern,
      patternLabel: patternLabel.trim() || normPattern.map(p => (p ? 'H' : 'L')).join('-'),
      targetCurve,
      vietnameseTrapVi: vietnameseTrapVi.trim()
    };
    try {
      if (editingId) {
        await adminLabService.update(editingId, payload);
        setNotice('Đã cập nhật cặp từ luyện nhấn giọng.');
      } else {
        await adminLabService.create(payload);
        setNotice('Đã thêm cặp từ luyện nhấn giọng mới.');
      }
      resetForm();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Lưu thất bại.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Xóa cặp từ luyện nhấn giọng này?')) return;
    try {
      await adminLabService.remove(id);
      setItems(prev => prev.filter(i => i.id !== id));
      if (editingId === id) resetForm();
    } catch (err: any) {
      setError(err?.message || 'Không xóa được.');
    }
  };

  const previewSpeak = (rawWord: string | undefined, speaker: 'female' | 'male') => {
    const clean = (rawWord || '').split(/[（(]/)[0].trim();
    if (clean) void soundService.speakJapanese(clean, 0.9, speaker);
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-500 dark:text-slate-400">
          Quản lý cặp từ đối chiếu cao độ (Pitch Accent) kèm nút nghe thử trực tiếp bằng <b>VOICEVOX</b>.
        </p>
        <button type="button" onClick={() => void load()} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 font-bold cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Tải
        </button>
      </div>

      {notice && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{notice}</div>}
      {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">{error}</div>}

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
            {editingId ? 'Sửa từ luyện nhấn giọng' : 'Thêm từ luyện nhấn giọng'}
          </h4>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-slate-500 inline-flex items-center gap-1 font-bold cursor-pointer">
              <X className="w-3.5 h-3.5" /> Hủy sửa
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input value={word} onChange={e => setWord(e.target.value)} required placeholder="Từ Nhật (vd: 雨 (あめ))" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-serif" />
          <input value={reading} onChange={e => setReading(e.target.value)} placeholder="Phiên âm (vd: a-me)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <input value={meaningVi} onChange={e => setMeaningVi(e.target.value)} required placeholder="Nghĩa tiếng Việt" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <select value={level} onChange={e => setLevel(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            {['N5', 'N4', 'N3', 'N2'].map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <input value={contrastWord} onChange={e => setContrastWord(e.target.value)} placeholder="Từ dễ nhầm (vd: 飴 (あめ))" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-serif" />
          <input value={contrastMeaningVi} onChange={e => setContrastMeaningVi(e.target.value)} placeholder="Nghĩa từ dễ nhầm" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <input value={moraeText} onChange={e => setMoraeText(e.target.value)} required placeholder="Mora cách nhau dấu phẩy (vd: あ, め)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-sans" />
          <input value={patternLabel} onChange={e => setPatternLabel(e.target.value)} placeholder="Nhãn (vd: H-L Atamadaka)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        </div>

        {parsedMorae.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
            <span className="text-[11px] font-bold text-slate-500">Bấm vào từng âm để đổi Cao (↑) / Thấp (↓):</span>
            {parsedMorae.map((m, i) => {
              const high = pattern[i] === 1;
              return (
                <button
                  key={`${m}_${i}`}
                  type="button"
                  onClick={() => setPattern(prev => prev.map((v, idx) => (idx === i ? (v === 1 ? 0 : 1) : v)))}
                  className={`px-3 py-1 rounded-lg font-bold border cursor-pointer font-jp-serif transition-transform ${
                    high
                      ? 'bg-teal-600 text-white border-teal-600 -translate-y-0.5'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {m} {high ? '↑' : '↓'}
                </button>
              );
            })}
          </div>
        )}

        <input value={vietnameseTrapVi} onChange={e => setVietnameseTrapVi(e.target.value)} placeholder="Lưu ý bẫy phát âm người Việt..." className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />

        <div className="flex justify-end">
          <button type="submit" className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {editingId ? 'Lưu cập nhật' : 'Thêm từ nhấn giọng'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map(item => (
          <div key={item.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-2">
            <div className="space-y-1.5 min-w-0">
              <div className="font-black text-sm text-slate-900 dark:text-white font-jp-serif">
                {item.word} <span className="text-[11px] font-semibold text-teal-600">({item.patternLabel})</span>
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                {item.meaningVi}{item.contrastWord ? ` · đối chiếu ${item.contrastWord} (${item.contrastMeaningVi || ''})` : ''}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {(item.morae || []).map((m, i) => (
                  <span key={`${m}_${i}`} className={`px-2 py-0.5 rounded font-jp-sans text-[11px] font-bold ${
                    item.pattern?.[i] === 1
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-300 dark:border-teal-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}>
                    {m}{item.pattern?.[i] === 1 ? '↑' : '↓'}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                <button type="button" onClick={() => previewSpeak(item.word, 'female')} className="px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Volume2 className="w-3 h-3" /> Aoi (nữ)
                </button>
                <button type="button" onClick={() => previewSpeak(item.word, 'male')} className="px-2 py-1 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Volume2 className="w-3 h-3" /> Haruto (nam)
                </button>
              </div>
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

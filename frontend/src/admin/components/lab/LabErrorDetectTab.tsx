import React, { useEffect, useState } from 'react';
import { Pencil, PlayCircle, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { adminLabService, type LabItemRecord } from '../../services/adminLabService';

const ERROR_TYPES = [
  { id: 'PARTICLE_MOTION_WO', label: 'Trợ từ động từ di chuyển (を → へ/に)' },
  { id: 'PARTICLE_WA_CONFUSION', label: 'Viết nhầm わ thay cho は' },
  { id: 'PARTICLE_NI_DE', label: 'Nhầm に và で chỉ địa điểm' },
  { id: 'PARTICLE_DUPLICATE', label: 'Lặp / dư trợ từ liên tiếp' },
  { id: 'FALSE_FRIEND', label: 'Nhầm từ vựng / bẫy Hán–Việt' },
  { id: 'POLITENESS', label: 'Sắc thái lịch sự (ます/です)' }
];

interface LabErrorDetectTabProps {
  onTestWithAi?: (item: LabItemRecord) => void;
}

export const LabErrorDetectTab: React.FC<LabErrorDetectTabProps> = ({ onTestWithAi }) => {
  const [items, setItems] = useState<LabItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [level, setLevel] = useState('N5');
  const [errorType, setErrorType] = useState('PARTICLE_MOTION_WO');
  const [errorTypeLabel, setErrorTypeLabel] = useState(ERROR_TYPES[0].label);
  const [peerName, setPeerName] = useState('Minh (AI Bạn học)');
  const [contextVi, setContextVi] = useState('');
  const [buggySentenceJp, setBuggySentenceJp] = useState('');
  const [expectedSentenceJp, setExpectedSentenceJp] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [ruleSummaryVi, setRuleSummaryVi] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminLabService.listByKind('ERROR_DETECT'));
    } catch (e: any) {
      setError(e?.message || 'Không tải được câu hỏi phát hiện lỗi sai.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setLevel('N5');
    setErrorType('PARTICLE_MOTION_WO');
    setErrorTypeLabel(ERROR_TYPES[0].label);
    setPeerName('Minh (AI Bạn học)');
    setContextVi('');
    setBuggySentenceJp('');
    setExpectedSentenceJp('');
    setKeywordsText('');
    setRuleSummaryVi('');
  };

  const startEdit = (item: LabItemRecord) => {
    setEditingId(item.id);
    setLevel(item.level || 'N5');
    setErrorType(item.errorType || 'PARTICLE_MOTION_WO');
    setErrorTypeLabel(item.errorTypeLabel || ERROR_TYPES[0].label);
    setPeerName(item.peerName || 'AI Bạn học');
    setContextVi(item.contextVi || '');
    setBuggySentenceJp(item.buggySentenceJp || '');
    setExpectedSentenceJp(item.expectedSentenceJp || '');
    setKeywordsText((item.expectedKeywordsVi || []).join(', '));
    setRuleSummaryVi(item.ruleSummaryVi || '');
    setNotice(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const payload = {
      kind: 'ERROR_DETECT' as const,
      level,
      errorType,
      errorTypeLabel: errorTypeLabel.trim() || ERROR_TYPES.find(t => t.id === errorType)?.label || errorType,
      peerName: peerName.trim() || 'AI Bạn học',
      contextVi: contextVi.trim(),
      buggySentenceJp: buggySentenceJp.trim(),
      expectedSentenceJp: expectedSentenceJp.trim(),
      expectedKeywordsVi: keywordsText.split(',').map(s => s.trim()).filter(Boolean),
      ruleSummaryVi: ruleSummaryVi.trim()
    };
    try {
      if (editingId) {
        await adminLabService.update(editingId, payload);
        setNotice('Đã cập nhật câu phát hiện lỗi sai (có hiệu lực ngay bên trang học viên).');
      } else {
        await adminLabService.create(payload);
        setNotice('Đã thêm câu phát hiện lỗi sai mới.');
      }
      resetForm();
      await load();
    } catch (err: any) {
      setError(err?.message || 'Lưu thất bại.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Xóa câu phát hiện lỗi sai này?')) return;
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
          Quản lý ngân hàng câu viết sai cho bài tập <b>Phát hiện lỗi sai (AI Bạn học)</b>. Mọi chỉnh sửa được dùng trực tiếp khi chấm bài.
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
            {editingId ? 'Sửa câu phát hiện lỗi sai' : 'Thêm câu phát hiện lỗi sai'}
          </h4>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-slate-500 inline-flex items-center gap-1 font-bold cursor-pointer">
              <X className="w-3.5 h-3.5" /> Hủy sửa
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <select
            value={errorType}
            onChange={e => {
              const id = e.target.value;
              setErrorType(id);
              const found = ERROR_TYPES.find(t => t.id === id);
              if (found) setErrorTypeLabel(found.label);
            }}
            className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            {ERROR_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <input value={peerName} onChange={e => setPeerName(e.target.value)} placeholder="Tên bạn học (vd: Lan)" className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <select value={level} onChange={e => setLevel(e.target.value)} className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            {['N5', 'N4', 'N3', 'N2'].map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <input value={contextVi} onChange={e => setContextVi(e.target.value)} placeholder="Bối cảnh ý bạn học muốn nói (tiếng Việt)" className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <input value={buggySentenceJp} onChange={e => setBuggySentenceJp(e.target.value)} required placeholder="Câu tiếng Nhật cố tình SAI *" className="sm:col-span-2 h-9 px-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-950 font-jp-sans" />
          <input value={expectedSentenceJp} onChange={e => setExpectedSentenceJp(e.target.value)} required placeholder="Câu tiếng Nhật chuẩn ĐÚNG *" className="sm:col-span-2 h-9 px-3 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-950 font-jp-sans" />
          <input value={keywordsText} onChange={e => setKeywordsText(e.target.value)} placeholder="Từ khóa chấm giải thích (phân cách dấu phẩy: へ, に, di chuyển)" className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <input value={ruleSummaryVi} onChange={e => setRuleSummaryVi(e.target.value)} placeholder="Tóm tắt quy tắc hiển thị sau khi chấm" className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {editingId ? 'Lưu cập nhật' : 'Thêm câu hỏi'}
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {items.map(item => (
          <div key={item.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-bold text-[10px]">{item.level}</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{item.errorTypeLabel || item.errorType}</span>
                <span className="text-[11px] text-slate-400">· {item.peerName}</span>
              </div>
              <div className="font-jp-sans text-sm">
                <span className="text-rose-600 line-through mr-2">{item.buggySentenceJp}</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">→ {item.expectedSentenceJp}</span>
              </div>
              {item.ruleSummaryVi && <div className="text-[11px] text-slate-500">{item.ruleSummaryVi}</div>}
            </div>
            <div className="flex gap-1.5 shrink-0">
              {onTestWithAi && (
                <button type="button" onClick={() => onTestWithAi(item)} className="px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-800 dark:text-indigo-300 font-bold inline-flex items-center gap-1 cursor-pointer">
                  <PlayCircle className="w-3.5 h-3.5" /> Test AI
                </button>
              )}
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

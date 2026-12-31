import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { adminPracticeService, type PracticeSessionDto } from '../../services/adminPracticeService';

const SKILL_LABELS: Record<string, string> = {
  ALL: 'Tất cả',
  LISTENING: 'Luyện nghe',
  SPEAKING: 'Luyện phát âm',
  VOCAB_WRITING: 'Viết từ vựng',
  KANJI_WRITING: 'Viết Kanji',
  ROLEPLAY: 'Hội thoại Quest 4'
};

export const PracticeSessionsAdminTab: React.FC = () => {
  const [skill, setSkill] = useState('ALL');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<PracticeSessionDto[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<PracticeSessionDto | null>(null);
  const [editScore, setEditScore] = useState(0);
  const [editNotes, setEditNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async (sk = skill, q = search) => {
    setLoading(true);
    try {
      const data = await adminPracticeService.listSessions(sk, q);
      setItems(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(skill, search);
  }, [skill]);

  const startEdit = (item: PracticeSessionDto) => {
    setEditing(item);
    setEditScore(item.scorePercent);
    setEditNotes(item.notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await adminPracticeService.updateSession(editing.id, { scorePercent: editScore, notes: editNotes });
    setEditing(null);
    setNotice('Đã cập nhật buổi luyện tập.');
    await load();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Xóa lịch sử buổi luyện tập này?')) return;
    await adminPracticeService.deleteSession(id);
    setNotice('Đã xóa buổi luyện tập.');
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(SKILL_LABELS).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSkill(key)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
              skill === key
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 max-w-md">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Tìm học viên, bài học hoặc ghi chú..."
          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none"
        />
        <button
          type="button"
          onClick={() => void load(skill, search)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Tải
        </button>
      </div>

      {notice && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{notice}</div>}

      {editing && (
        <form onSubmit={handleSaveEdit} className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm">Chỉnh sửa: {editing.title} ({editing.username})</h4>
            <button type="button" onClick={() => setEditing(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="text-xs font-semibold">
              Điểm (%)
              <input
                type="number"
                min={0}
                max={100}
                value={editScore}
                onChange={e => setEditScore(Number(e.target.value))}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </label>
            <label className="sm:col-span-3 text-xs font-semibold">
              Ghi chú Admin
              <input
                value={editNotes}
                onChange={e => setEditNotes(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </label>
          </div>
          <button type="submit" className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Lưu thay đổi
          </button>
        </form>
      )}

      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500">
            Chưa có buổi luyện tập nào khớp bộ lọc.
          </div>
        ) : (
          items.map(s => {
            const expanded = expandedId === s.id;
            return (
              <div key={s.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                        {SKILL_LABELS[s.skill] || s.skill}
                      </span>
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">{s.title}</span>
                      <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">{s.scorePercent}%</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Học viên: <b>{s.username}</b> • {s.correctItems}/{s.totalItems} đạt • {s.coachMode || 'LOCAL'} • {s.createdAt ? new Date(s.createdAt).toLocaleString('vi-VN') : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(s.turns?.length || s.weakItems?.length || s.notes) && (
                      <button type="button" onClick={() => setExpandedId(expanded ? null : s.id)} className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />} Chi tiết
                      </button>
                    )}
                    <button type="button" onClick={() => startEdit(s)} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => void handleDelete(s.id)} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                {expanded && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                    {s.weakItems?.length > 0 && (
                      <div><b>Mục cần ôn lại:</b> {s.weakItems.join(', ')}</div>
                    )}
                    {s.notes && <div><b>Nhận xét / ghi chú:</b> {s.notes}</div>}
                    {s.turns && s.turns.length > 0 && (
                      <div className="space-y-1 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl">
                        {s.turns.map((t, ti) => (
                          <div key={ti}><b>{t.role}:</b> {t.text}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

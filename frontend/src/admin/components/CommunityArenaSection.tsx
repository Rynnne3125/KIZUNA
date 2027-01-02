import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, FileText, Plus, RefreshCw, Search, Trash2, Trophy, X } from 'lucide-react';
import type { Milestone, Stage } from '../types/adminTypes';
import { authService } from '../../user/services/authService';

interface WhitelistOption {
  id: string;
  milestoneId: string;
  level: string;
  label: string;
  subLabel: string;
  meaning: string;
}

interface CommunityQuizSetDto {
  id: string;
  title: string;
  description: string;
  level: string;
  milestoneIds: string[];
  vocabWhitelistIds: string[];
  kanjiWhitelistIds: string[];
  grammarWhitelistIds: string[];
  questionCount: number;
  secondsPerQuestion: number;
  published: boolean;
  vocabCount: number;
  kanjiCount: number;
  grammarCount: number;
}

interface CommunityArenaSectionProps {
  milestones: Milestone[];
  stages?: Stage[];
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function inferMilestoneLevel(m: Milestone, stageMap: Map<string, Stage>): string {
  const direct = String(m.jlptLevel || '').toUpperCase();
  if (/^N[1-5]$/.test(direct)) return direct;
  const stage = stageMap.get(m.stageId || m.stage_id || '');
  const stageLvl = String(stage?.jlptLevel || stage?.title || '').toUpperCase();
  const stageMatch = stageLvl.match(/\bN[1-5]\b/);
  if (stageMatch) return stageMatch[0];
  const idMatch = `${m.id} ${m.title || ''}`.toUpperCase().match(/\bN[1-5]\b/);
  if (idMatch) return idMatch[0];
  if (/minna_b\d+/i.test(m.id)) {
    const num = Number((m.id.match(/b(\d+)/i) || [])[1] || 0);
    return num > 25 ? 'N4' : 'N5';
  }
  return '';
}

function formatMilestoneLabel(m: Milestone, stageMap: Map<string, Stage>): string {
  const lvl = inferMilestoneLevel(m, stageMap);
  const title = (m.title || '').trim();
  if (title) return lvl ? `${lvl} · ${title}` : title;
  const stage = stageMap.get(m.stageId || m.stage_id || '');
  if (stage?.title) return `${stage.title} · ${m.id}`;
  return m.id;
}

export const CommunityArenaSection: React.FC<CommunityArenaSectionProps> = ({ milestones, stages = [] }) => {
  const [sets, setSets] = useState<CommunityQuizSetDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('N5');
  const [questionCount, setQuestionCount] = useState(10);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(20);
  const [published, setPublished] = useState(true);
  const [selectedMilestones, setSelectedMilestones] = useState<string[]>(['ms_minna_b01']);
  const [milestoneFilterLevel, setMilestoneFilterLevel] = useState<string>('ALL');
  const [milestoneSearch, setMilestoneSearch] = useState('');

  const [vocabPool, setVocabPool] = useState<WhitelistOption[]>([]);
  const [kanjiPool, setKanjiPool] = useState<WhitelistOption[]>([]);
  const [grammarPool, setGrammarPool] = useState<WhitelistOption[]>([]);
  const [loadingPool, setLoadingPool] = useState(false);
  const [poolTab, setPoolTab] = useState<'vocab' | 'kanji' | 'grammar'>('vocab');
  const [poolSearch, setPoolSearch] = useState('');

  const [selectedVocab, setSelectedVocab] = useState<Set<string>>(new Set());
  const [selectedKanji, setSelectedKanji] = useState<Set<string>>(new Set());
  const [selectedGrammar, setSelectedGrammar] = useState<Set<string>>(new Set());

  const headers = (): HeadersInit => {
    const jwt = authService.getBackendJwt();
    return {
      'Content-Type': 'application/json',
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {})
    };
  };

  const loadSets = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/arena/sets`, { headers: headers() });
      if (res.ok) {
        const env = await res.json();
        setSets(Array.isArray(env?.data) ? env.data : []);
      }
    } catch {
      setNotice({ ok: false, text: 'Không thể tải danh sách bài tập lớn từ máy chủ.' });
    } finally {
      setLoading(false);
    }
  };

  const loadWhitelistPool = async (msIds: string[], lvl: string, q: string) => {
    setLoadingPool(true);
    try {
      const params = new URLSearchParams();
      if (msIds.length > 0) params.set('milestoneIds', msIds.join(','));
      if (lvl && lvl !== 'MIXED') params.set('level', lvl);
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/arena/whitelist-options?${params.toString()}`, {
        headers: headers()
      });
      if (res.ok) {
        const env = await res.json();
        setVocabPool(env?.data?.vocabulary || []);
        setKanjiPool(env?.data?.kanji || []);
        setGrammarPool(env?.data?.grammar || []);
      }
    } finally {
      setLoadingPool(false);
    }
  };

  useEffect(() => {
    void loadSets();
  }, []);

  useEffect(() => {
    void loadWhitelistPool(selectedMilestones, level, poolSearch);
  }, [selectedMilestones, level, poolSearch]);

  const stageMap = useMemo(() => new Map(stages.map(s => [s.id, s])), [stages]);
  const milestoneLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of milestones) {
      map.set(m.id, formatMilestoneLabel(m, stageMap));
    }
    return map;
  }, [milestones, stageMap]);

  const milestoneOptions = useMemo(() => {
    const q = milestoneSearch.trim().toLowerCase();
    return milestones.filter(m => {
      const lvl = inferMilestoneLevel(m, stageMap);
      if (milestoneFilterLevel !== 'ALL' && lvl !== milestoneFilterLevel) return false;
      if (!q) return true;
      const label = formatMilestoneLabel(m, stageMap).toLowerCase();
      return label.includes(q) || m.id.toLowerCase().includes(q);
    });
  }, [milestones, stageMap, milestoneFilterLevel, milestoneSearch]);

  const toggleMilestone = (id: string) => {
    setSelectedMilestones(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSetId = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
    setter(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setLevel('N5');
    setQuestionCount(10);
    setSecondsPerQuestion(20);
    setPublished(true);
    setSelectedMilestones(['ms_minna_b01']);
    setSelectedVocab(new Set());
    setSelectedKanji(new Set());
    setSelectedGrammar(new Set());
  };

  const handleEdit = (s: CommunityQuizSetDto) => {
    setEditingId(s.id);
    setTitle(s.title);
    setDescription(s.description || '');
    setLevel(s.level || 'MIXED');
    setQuestionCount(s.questionCount || 10);
    setSecondsPerQuestion(s.secondsPerQuestion || 20);
    setPublished(Boolean(s.published));
    setSelectedMilestones(s.milestoneIds || []);
    setSelectedVocab(new Set(s.vocabWhitelistIds || []));
    setSelectedKanji(new Set(s.kanjiWhitelistIds || []));
    setSelectedGrammar(new Set(s.grammarWhitelistIds || []));
    setNotice(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setNotice({ ok: false, text: 'Vui lòng nhập tiêu đề bài tập lớn.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        level,
        milestoneIds: selectedMilestones,
        vocabWhitelistIds: Array.from(selectedVocab),
        kanjiWhitelistIds: Array.from(selectedKanji),
        grammarWhitelistIds: Array.from(selectedGrammar),
        questionCount,
        secondsPerQuestion,
        published
      };
      const url = editingId
        ? `${API_BASE_URL}/api/v1/admin/arena/sets/${encodeURIComponent(editingId)}`
        : `${API_BASE_URL}/api/v1/admin/arena/sets`;
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: headers(),
        body: JSON.stringify(payload)
      });
      const env = await res.json().catch(() => null);
      if (res.ok) {
        setNotice({ ok: true, text: env?.message || 'Đã lưu bài tập lớn thành công.' });
        resetForm();
        await loadSets();
      } else {
        setNotice({ ok: false, text: env?.message || `Lưu thất bại (HTTP ${res.status}).` });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`${API_BASE_URL}/api/v1/admin/arena/sets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: headers()
    });
    if (res.ok) {
      setNotice({ ok: true, text: 'Đã xóa bài tập lớn.' });
      await loadSets();
    }
  };

  const currentPool = poolTab === 'vocab' ? vocabPool : poolTab === 'kanji' ? kanjiPool : grammarPool;
  const currentSelected = poolTab === 'vocab' ? selectedVocab : poolTab === 'kanji' ? selectedKanji : selectedGrammar;
  const currentSetter = poolTab === 'vocab' ? setSelectedVocab : poolTab === 'kanji' ? setSelectedKanji : setSelectedGrammar;

  const totalPicked = selectedVocab.size + selectedKanji.size + selectedGrammar.size;

  return (
    <div className="space-y-6 pb-8">
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-emerald-600" />
              Quản Lý Bài Tập Lớn Cộng Đồng (Whitelist)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Tạo bộ câu hỏi ôn tập cộng đồng từ kho từ vựng, Kanji và ngữ pháp theo Whitelist. Học viên mở phòng ngay trong trang Ôn thi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSets()}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border flex items-center gap-2 ${
            notice.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {editingId ? 'Chỉnh sửa bài tập lớn' : 'Tạo bài tập lớn mới'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-slate-500 flex items-center gap-1 cursor-pointer">
              <X className="w-3.5 h-3.5" /> Hủy sửa
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="md:col-span-2 space-y-1">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Tiêu đề</label>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="VD: Tổng ôn N5 Tuần 1 (Từ vựng + Kanji + Ngữ pháp)"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Cấp độ JLPT</label>
            <select
              value={level}
              onChange={e => setLevel(e.target.value)}
              className="w-full h-10 py-0 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs leading-normal"
            >
              {['N5', 'N4', 'N3', 'N2', 'N1', 'MIXED'].map(lvl => (
                <option key={lvl} value={lvl}>{lvl === 'MIXED' ? 'Tổng hợp (MIXED)' : lvl}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Số câu</label>
              <input
                type="number"
                min={4}
                max={30}
                value={questionCount}
                onChange={e => setQuestionCount(Number(e.target.value))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Giây/câu</label>
              <input
                type="number"
                min={10}
                max={60}
                value={secondsPerQuestion}
                onChange={e => setSecondsPerQuestion(Number(e.target.value))}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Mô tả ngắn hướng dẫn cho học viên..."
            className="flex-1 h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
            <input type="checkbox" checked={published} onChange={e => setPublished(e.target.checked)} />
            Công khai bên trang Ôn thi
          </label>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Chọn bài học / cột mốc nguồn ({selectedMilestones.length} đã chọn — để trống để lấy toàn bộ cấp độ):
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'N5', 'N4', 'N3', 'N2', 'N1'].map(lvl => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setMilestoneFilterLevel(lvl)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                    milestoneFilterLevel === lvl
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {lvl === 'ALL' ? 'Tất cả' : lvl}
                </button>
              ))}
              <div className="relative">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  value={milestoneSearch}
                  onChange={e => setMilestoneSearch(e.target.value)}
                  placeholder="Tìm tên bài..."
                  className="h-7 pl-6 pr-2 w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                />
              </div>
            </div>
          </div>

          {selectedMilestones.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedMilestones.map(id => (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleMilestone(id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold cursor-pointer hover:bg-emerald-700"
                  title={`Mã gốc: ${id} (bấm để bỏ chọn)`}
                >
                  <span>{milestoneLabelMap.get(id) || id}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
            {milestoneOptions.length === 0 ? (
              <div className="text-[11px] text-slate-500 p-1">Không tìm thấy bài học phù hợp.</div>
            ) : (
              milestoneOptions.map(m => {
                const active = selectedMilestones.includes(m.id);
                const readable = milestoneLabelMap.get(m.id) || m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMilestone(m.id)}
                    title={`Mã bài học: ${m.id}`}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {readable}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700 gap-1">
              {[
                { id: 'vocab', label: `Từ vựng (${selectedVocab.size})`, icon: BookOpen },
                { id: 'kanji', label: `Kanji (${selectedKanji.size})`, icon: FileText },
                { id: 'grammar', label: `Ngữ pháp (${selectedGrammar.size})`, icon: FileText }
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPoolTab(t.id as 'vocab' | 'kanji' | 'grammar')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    poolTab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={poolSearch}
                  onChange={e => setPoolSearch(e.target.value)}
                  placeholder="Tìm trong Whitelist..."
                  className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => currentSetter(new Set([...currentSelected, ...currentPool.map(i => i.id)]))}
                className="h-8 px-2.5 rounded-lg border border-emerald-200 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
              >
                Chọn hết
              </button>
              <button
                type="button"
                onClick={() => currentSetter(new Set())}
                className="h-8 px-2.5 rounded-lg border border-slate-200 text-slate-600 dark:text-slate-300 text-[11px] font-bold cursor-pointer"
              >
                Bỏ chọn
              </button>
            </div>
          </div>

          <div className="text-[11px] text-slate-500">
            {totalPicked === 0
              ? 'Nếu không chọn lẻ từng thẻ, hệ thống tự động lấy toàn bộ mục thuộc các cột mốc đã chọn.'
              : `Đã ghim Whitelist thủ công: ${selectedVocab.size} từ vựng · ${selectedKanji.size} Kanji · ${selectedGrammar.size} ngữ pháp (tổng ${totalPicked}).`}
          </div>

          {loadingPool ? (
            <div className="py-6 text-center text-xs text-slate-500">Đang tải dữ liệu Whitelist...</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {currentPool.map(item => {
                const checked = currentSelected.has(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-emerald-50 border-emerald-400 dark:bg-emerald-950/40 dark:border-emerald-700'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSetId(currentSetter, item.id)}
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate font-jp-sans">
                        {item.label}{' '}
                        {item.subLabel && <span className="font-normal text-slate-500">({item.subLabel})</span>}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">{item.meaning}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Đang lưu...' : editingId ? 'Lưu cập nhật' : 'Phát hành bài tập lớn'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sets.map(s => (
          <div key={s.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-extrabold text-sm text-slate-900 dark:text-white">{s.title}</div>
                <div className="text-slate-500 mt-0.5">{s.description || 'Không có mô tả'}</div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                s.published ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-200 text-slate-700'
              }`}>
                {s.published ? 'CÔNG KHAI' : 'NHÁP'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-bold">{s.level}</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">{s.vocabCount} từ · {s.kanjiCount} kanji · {s.grammarCount} ngữ pháp</span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">{s.questionCount} câu · {s.secondsPerQuestion}s/câu</span>
            </div>
            {s.milestoneIds && s.milestoneIds.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {s.milestoneIds.slice(0, 4).map(msId => (
                  <span
                    key={msId}
                    className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold border border-emerald-200/70 dark:border-emerald-800"
                  >
                    {milestoneLabelMap.get(msId) || msId}
                  </span>
                ))}
                {s.milestoneIds.length > 4 && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-semibold">
                    +{s.milestoneIds.length - 4} bài khác
                  </span>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => handleEdit(s)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">
                Chỉnh sửa
              </button>
              <button type="button" onClick={() => void handleDelete(s.id)} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold flex items-center gap-1 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" /> Xóa
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

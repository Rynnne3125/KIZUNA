import React, { useEffect, useState } from 'react';
import { Database, Headphones, MessageCircle, Mic, PenTool, RefreshCw, Sparkles, Volume2 } from 'lucide-react';
import { adminPracticeService, type PracticeOverviewDto } from '../../services/adminPracticeService';
import { SampleDialoguesAdminTab } from './SampleDialoguesAdminTab';
import { PracticeSessionsAdminTab } from './PracticeSessionsAdminTab';

export const PracticeHubAdminSection: React.FC = () => {
  const [tab, setTab] = useState<'overview' | 'dialogues' | 'sessions'>('overview');
  const [overview, setOverview] = useState<PracticeOverviewDto | null>(null);
  const [loading, setLoading] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await adminPracticeService.getOverview();
      setOverview(data);
    } catch {
      // Keep UI clean without dummy metrics
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const skillCards = [
    { key: 'LISTENING', label: 'Luyện nghe', icon: Headphones },
    { key: 'SPEAKING', label: 'Luyện phát âm', icon: Mic },
    { key: 'VOCAB_WRITING', label: 'Viết từ vựng', icon: PenTool },
    { key: 'KANJI_WRITING', label: 'Viết Kanji', icon: PenTool },
    { key: 'ROLEPLAY', label: 'Hội thoại Quest 4', icon: MessageCircle }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Headphones className="w-5 h-5 text-emerald-600" />
            <span>Quản lý Luyện tập & Hội thoại mẫu</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cache Firestore `sample_dialogue_cache` giúp tái sử dụng hội thoại mẫu miễn phí (tiết kiệm tối đa quota Gemini) và lưu lịch sử `user_practice_sessions`.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-2 flex-wrap border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'overview', label: 'Tổng quan & VOICEVOX' },
          { id: 'dialogues', label: `Hội thoại mẫu (${overview?.sampleDialogueCacheCount ?? 0})` },
          { id: 'sessions', label: `Lịch sử luyện tập (${overview?.totalSessions ?? 0})` }
        ].map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as 'overview' | 'dialogues' | 'sessions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          {/* 5 skills KPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {skillCards.map(sc => {
              const Icon = sc.icon;
              const count = overview?.countsBySkill?.[sc.key] ?? 0;
              const avg = overview?.avgScoreBySkill?.[sc.key] ?? 0;
              return (
                <div key={sc.key} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <Icon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{sc.label}</span>
                  </div>
                  <div className="text-2xl font-black text-slate-900 dark:text-white">{count}</div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                    Điểm TB: {avg}%
                  </div>
                </div>
              );
            })}
          </div>

          {/* VOICEVOX + AI status cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900 dark:text-white">
                <Volume2 className="w-4 h-4 text-emerald-600" /> Trạng thái VOICEVOX & Audio Cache
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                <div>Nguồn đang dùng: <b>{overview?.ttsStatus?.provider || '—'}</b></div>
                <div>VOICEVOX: <b>{overview?.ttsStatus?.voicevoxEnabled ? 'Đang bật' : 'Tắt'}</b></div>
                <div>Cache RAM: <b>{overview?.ttsStatus?.memoryCacheEntries ?? 0} mục</b></div>
                <div>Cache đĩa WAV: <b>{overview?.ttsStatus?.diskCacheFiles ?? 0} file</b></div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900 dark:text-white">
                <Sparkles className="w-4 h-4 text-amber-600" /> Cấu hình AI & Cache tiết kiệm quota
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                <div>Gemini API: <b>{overview?.aiStatus?.geminiConfigured ? overview?.aiStatus?.geminiModel : 'Chưa gắn key'}</b></div>
                <div>Ollama / Local LLM: <b>{overview?.aiStatus?.localLlmEnabled ? overview?.aiStatus?.localLlmModel : 'Tắt (mặc định)'}</b></div>
                <div className="col-span-2 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Hội thoại mẫu đã cache Firestore: <b>{overview?.sampleDialogueCacheCount ?? 0} bộ</b></span>
                </div>
              </div>
            </div>
          </div>

          {/* Top weak items */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">Top mục học viên hay sai / cần ôn lại</h4>
            {overview?.topWeakItems && overview.topWeakItems.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {overview.topWeakItems.map(w => (
                  <span key={w.item} className="px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs font-bold">
                    {w.item} ({w.count})
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Chưa có dữ liệu từ yếu từ các buổi luyện tập.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'dialogues' && <SampleDialoguesAdminTab />}
      {tab === 'sessions' && <PracticeSessionsAdminTab />}
    </div>
  );
};

import React, { useState } from 'react';
import { BookOpenCheck, Camera, GraduationCap, Mic, Network, ShieldAlert } from 'lucide-react';
import { PitchAccentCoachPanel } from '../components/lab/PitchAccentCoachPanel';
import { KnowledgeGraphPanel } from '../components/lab/KnowledgeGraphPanel';
import { ProtegeEffectPanel } from '../components/lab/ProtegeEffectPanel';
import { FalseFriendsRadarPanel } from '../components/lab/FalseFriendsRadarPanel';
import { ImmersionPanel } from '../components/lab/ImmersionPanel';

type LabTabId = 'pitch' | 'graph' | 'error-detect' | 'false-friends' | 'reading';

const LAB_TABS: Array<{ id: LabTabId; label: string; kanji: string; icon: React.ReactNode }> = [
  { id: 'pitch', label: 'Luyện nhấn giọng', kanji: '音', icon: <Mic className="w-4 h-4" /> },
  { id: 'graph', label: 'Sơ đồ Kanji liên quan', kanji: '網', icon: <Network className="w-4 h-4" /> },
  { id: 'error-detect', label: 'Phát hiện lỗi sai', kanji: '誤', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'false-friends', label: 'Từ dễ nhầm Hán–Việt', kanji: '罠', icon: <ShieldAlert className="w-4 h-4" /> },
  { id: 'reading', label: 'Đọc chữ Nhật thực tế', kanji: '読', icon: <Camera className="w-4 h-4" /> }
];

export const InnovationLabPage: React.FC = () => {
  const [tab, setTab] = useState<LabTabId>('pitch');

  return (
    <div className="max-w-6xl mx-auto pb-16 space-y-5">
      <div className="bg-gradient-to-br from-white to-stone-50 dark:from-slate-900 dark:to-slate-900/95 border border-slate-200 dark:border-slate-800 border-l-4 border-l-rose-600 rounded-2xl p-5 sm:p-7 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-jp-serif m-0 flex items-center gap-2">
              <BookOpenCheck className="w-6 h-6 text-rose-600" />
              Góc Luyện Tập Thông Minh
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              5 bài tập thực hành dành riêng cho người Việt học tiếng Nhật: luyện phát âm chuẩn, học chữ Hán theo nhóm từ, sửa lỗi câu sai, tránh hiểu nhầm từ Hán–Việt và đọc biển báo thực tế.
            </p>
          </div>
          <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            5 bài luyện tập
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {LAB_TABS.map(item => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border flex items-center gap-2 cursor-pointer transition-all ${
                active
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-rose-400'
              }`}
            >
              <span className="font-jp-serif font-black opacity-85">{item.kanji}</span>
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'pitch' && <PitchAccentCoachPanel />}
      {tab === 'graph' && <KnowledgeGraphPanel />}
      {tab === 'error-detect' && <ProtegeEffectPanel />}
      {tab === 'false-friends' && <FalseFriendsRadarPanel />}
      {tab === 'reading' && <ImmersionPanel />}
    </div>
  );
};

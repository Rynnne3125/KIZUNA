import React, { useState } from 'react';
import { BookOpenCheck, Sparkles, Network, AlertTriangle, AudioLines, BookOpen } from 'lucide-react';
import type { LabItemRecord } from '../services/adminLabService';
import { LabRelatedKanjiTab } from './lab/LabRelatedKanjiTab';
import { LabErrorDetectTab } from './lab/LabErrorDetectTab';
import { LabPitchAccentTab } from './lab/LabPitchAccentTab';
import { LabTextItemsTab } from './lab/LabTextItemsTab';
import { LabEvaluationsTab } from './lab/LabEvaluationsTab';

type LabTabId = 'RELATED_KANJI' | 'ERROR_DETECT' | 'PITCH_ACCENT' | 'FALSE_FRIEND' | 'READING_SAMPLE' | 'EVALUATIONS';

const LAB_TABS: Array<{ id: LabTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'RELATED_KANJI', label: 'Kanji liên quan', icon: Network },
  { id: 'ERROR_DETECT', label: 'Phát hiện lỗi sai', icon: AlertTriangle },
  { id: 'PITCH_ACCENT', label: 'Luyện nhấn giọng', icon: AudioLines },
  { id: 'FALSE_FRIEND', label: 'Từ dễ nhầm', icon: BookOpenCheck },
  { id: 'READING_SAMPLE', label: 'Đọc thực tế', icon: BookOpen },
  { id: 'EVALUATIONS', label: 'Kết quả & Đánh giá AI', icon: Sparkles }
];

export const PracticeLabAdminSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LabTabId>('RELATED_KANJI');
  const [testChallenge, setTestChallenge] = useState<LabItemRecord | null>(null);

  return (
    <div className="space-y-5 pb-8">
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5">
        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <BookOpenCheck className="w-5 h-5 text-emerald-600" />
          Quản Lý Góc Luyện Tập Thông Minh
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Thêm / sửa / xóa toàn bộ nội dung cho Kanji liên quan, Phát hiện lỗi sai, Luyện nhấn giọng (kèm nghe thử VOICEVOX), Bẫy từ Hán–Việt, Đọc thực tế và theo dõi kết quả đánh giá AI.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl bg-white dark:bg-slate-900 p-1.5 border border-slate-200 dark:border-slate-800">
        {LAB_TABS.map(t => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'RELATED_KANJI' && <LabRelatedKanjiTab />}
      {activeTab === 'ERROR_DETECT' && (
        <LabErrorDetectTab
          onTestWithAi={item => {
            setTestChallenge(item);
            setActiveTab('EVALUATIONS');
          }}
        />
      )}
      {activeTab === 'PITCH_ACCENT' && <LabPitchAccentTab />}
      {activeTab === 'FALSE_FRIEND' && <LabTextItemsTab kind="FALSE_FRIEND" />}
      {activeTab === 'READING_SAMPLE' && <LabTextItemsTab kind="READING_SAMPLE" />}
      {activeTab === 'EVALUATIONS' && <LabEvaluationsTab preselectedChallenge={testChallenge} />}
    </div>
  );
};

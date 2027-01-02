import React, { useEffect, useState } from 'react';
import { BarList } from '@tremor/react';
import { BarChart3, TrendingDown } from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/admin/components/ui/table';
import { Badge } from '@/admin/components/ui/badge';
import { AdminUser, LearningAnalyticsData, Milestone, Stage } from '../../types/adminTypes';
import { ContentKind } from '../ContentEditorModal';
import { BentoBox } from './BentoBox';
import { AnalyticsSection } from './AnalyticsSection';

export interface ReportsSectionProps {
  users: AdminUser[];
  contentStats: Array<{ name: string; value: number }>;
  analytics: LearningAnalyticsData | null;
  stages: Stage[];
  milestones: Milestone[];
  initialSubTab?: 'summary' | 'funnel';
  onEditMilestone: (milestone: Milestone) => void;
  onOpenContentModal: (kind: ContentKind, item: any) => void;
}

export const ReportsSection: React.FC<ReportsSectionProps> = ({
  users,
  contentStats,
  analytics,
  stages,
  milestones,
  initialSubTab = 'summary',
  onEditMilestone,
  onOpenContentModal
}) => {
  const [subTab, setSubTab] = useState<'summary' | 'funnel'>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const levelCounts: Record<string, number> = {
    'Tân binh': 0,
    'N5': 0,
    'N4': 0,
    'N3': 0,
    'N2': 0,
    'N1': 0,
  };
  users.forEach(u => {
    const lvl = (u.level || 'Tân binh').toUpperCase();
    if (lvl.includes('N1')) levelCounts['N1']++;
    else if (lvl.includes('N2')) levelCounts['N2']++;
    else if (lvl.includes('N3')) levelCounts['N3']++;
    else if (lvl.includes('N4')) levelCounts['N4']++;
    else if (lvl.includes('N5')) levelCounts['N5']++;
    else levelCounts['Tân binh']++;
  });

  const levelBarData = Object.entries(levelCounts).map(([name, value]) => ({ name, value }));

  const totalXpSystem = users.reduce((sum, u) => sum + (Number(u.totalXp) || 0), 0);
  const totalActivePoints = users.reduce((sum, u) => sum + (Number(u.activePoints) || 0), 0);
  const placementCompletedCount = users.filter(u => u.placementVerified || (u.placementScore && u.placementScore > 0)).length;

  const topLearners = [...users]
    .sort((a, b) => ((Number(b.totalXp) || 0) + (Number(b.activePoints) || 0)) - ((Number(a.totalXp) || 0) + (Number(a.activePoints) || 0)))
    .slice(0, 6);

  return (
    <div className="space-y-4 sm:space-y-6 pb-8 w-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('summary')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'summary'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Báo cáo tổng hợp
          </button>
          <button
            type="button"
            onClick={() => setSubTab('funnel')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'funnel'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" /> Phễu rơi rụng & Điểm nghẽn
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Gộp Báo cáo tổng hợp và Phân tích học tập giúp xác định bài học khó để cân bằng lộ trình.
        </p>
      </div>

      {subTab === 'funnel' ? (
        <AnalyticsSection
          analytics={analytics}
          users={users}
          stages={stages}
          milestones={milestones}
          onEditMilestone={onEditMilestone}
          onOpenContentModal={onOpenContentModal}
        />
      ) : (
        <div className="grid grid-cols-12 gap-4 sm:gap-6 w-full min-w-0">
      <BentoBox colSpan="col-span-12 sm:col-span-4 md:col-span-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Tổng XP toàn hệ thống</div>
        <div className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-800 dark:text-white truncate">{totalXpSystem.toLocaleString()} XP</div>
        <div className="text-xs text-slate-500 mt-2 truncate">Tích lũy từ {users.length} tài khoản</div>
      </BentoBox>

      <BentoBox colSpan="col-span-12 sm:col-span-4 md:col-span-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Tổng Điểm Năng Động</div>
        <div className="text-2xl sm:text-3xl lg:text-4xl font-black text-amber-600 dark:text-amber-400 truncate">{totalActivePoints.toLocaleString()} AP</div>
        <div className="text-xs text-slate-500 mt-2 truncate">Điểm thi đua bảng xếp hạng</div>
      </BentoBox>

      <BentoBox colSpan="col-span-12 sm:col-span-4 md:col-span-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Đã thẩm định năng lực</div>
        <div className="text-2xl sm:text-3xl lg:text-4xl font-black text-emerald-600 dark:text-emerald-400 truncate">
          {placementCompletedCount} / {users.length}
        </div>
        <div className="text-xs text-slate-500 mt-2 truncate">Học viên hoàn thành bài test đầu vào</div>
      </BentoBox>

      <BentoBox colSpan="col-span-12 md:col-span-6">
        <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white mb-2">Phân bố trình độ học viên (JLPT)</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Thống kê theo cấp độ hiện tại trên Firestore</p>
        <BarList data={levelBarData} color="emerald" className="mt-2" />
      </BentoBox>

      <BentoBox colSpan="col-span-12 md:col-span-6">
        <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white mb-2">Thống kê tài nguyên học liệu</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Số lượng bản ghi hiện có trong cơ sở dữ liệu</p>
        <BarList data={contentStats} color="amber" className="mt-2" />
      </BentoBox>

      <BentoBox colSpan="col-span-12">
        <div className="mb-4">
          <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white">Bảng xếp hạng học viên tích cực nhất</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Top học viên dẫn đầu về XP và Điểm Năng Động</p>
        </div>

        {/* Dạng Mobile Card List (cho màn hình nhỏ, hoàn toàn không cần cuộn ngang) */}
        <div className="block sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {topLearners.map((u, idx) => (
            <div key={u.id} className="py-3 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                  idx === 0 ? 'bg-amber-400 text-slate-900 font-extrabold shadow-sm' :
                  idx === 1 ? 'bg-slate-200 text-slate-800 font-extrabold' :
                  idx === 2 ? 'bg-amber-600 text-white font-extrabold' :
                  'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}>
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                    {u.fullName || u.username || 'Ẩn danh'}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{u.level || 'Tân binh'}</span>
                    <span>•</span>
                    <span>🔥 {u.currentStreak || 0} ngày</span>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-extrabold text-xs text-emerald-600 dark:text-emerald-400">
                  {(u.activePoints || 0).toLocaleString()} AP
                </div>
                <div className="text-[10px] text-slate-400">
                  {(u.totalXp || 0).toLocaleString()} XP
                </div>
              </div>
            </div>
          ))}
          {topLearners.length === 0 && (
            <div className="py-6 text-center text-xs text-slate-500">
              Chưa có dữ liệu học viên
            </div>
          )}
        </div>

        {/* Dạng Desktop Table (chỉ hiện từ sm trở lên, có overflow-x-auto an toàn) */}
        <div className="hidden sm:block w-full max-w-full overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
          <Table className="w-full">
            <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
              <TableRow>
                <TableHead className="pl-6">Hạng</TableHead>
                <TableHead>Học viên</TableHead>
                <TableHead>Cấp độ</TableHead>
                <TableHead>Chuỗi Streak</TableHead>
                <TableHead>Tổng XP</TableHead>
                <TableHead className="text-right pr-6">Điểm Năng Động</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topLearners.map((u, idx) => (
                <TableRow key={u.id}>
                  <TableCell className="pl-6 font-bold text-slate-700 dark:text-slate-300">#{idx + 1}</TableCell>
                  <TableCell>
                    <div className="font-semibold text-slate-800 dark:text-white">{u.fullName || u.username || 'Ẩn danh'}</div>
                    <div className="text-xs text-slate-400">{u.email}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{u.level || 'Tân binh'}</Badge>
                  </TableCell>
                  <TableCell className="font-semibold text-orange-600">{u.currentStreak || 0} ngày</TableCell>
                  <TableCell className="font-semibold text-slate-700 dark:text-slate-200">{(u.totalXp || 0).toLocaleString()} XP</TableCell>
                  <TableCell className="text-right pr-6 font-bold text-emerald-600">{(u.activePoints || 0).toLocaleString()} AP</TableCell>
                </TableRow>
              ))}
              {topLearners.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-slate-500 text-xs">
                    Chưa có dữ liệu học viên
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </BentoBox>
        </div>
      )}
    </div>
  );
};

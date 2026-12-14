import React, { useState } from 'react';
import { Users, TrendingUp, AlertTriangle, ArrowDownRight, Settings } from 'lucide-react';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { AdminUser, LearningAnalyticsData, Milestone, Stage } from '../../types/adminTypes';
import { ContentKind } from '../ContentEditorModal';
import { BentoBox } from './BentoBox';
import { KillerKnowledgePanel } from './KillerKnowledgePanel';

export interface AnalyticsSectionProps {
  analytics: LearningAnalyticsData | null;
  users: AdminUser[];
  stages: Stage[];
  milestones: Milestone[];
  onEditMilestone: (milestone: Milestone) => void;
  onOpenContentModal: (kind: ContentKind, item: any) => void;
}

export const AnalyticsSection: React.FC<AnalyticsSectionProps> = ({
  analytics,
  users,
  stages,
  milestones,
  onEditMilestone,
  onOpenContentModal
}) => {
  const [funnelStageFilter, setFunnelStageFilter] = useState<string>('ALL');

  const funnelSteps = (analytics?.funnelSteps || []).filter(
    step => funnelStageFilter === 'ALL' || step.stageId === funnelStageFilter
  );

  const maxReached = Math.max(1, ...(analytics?.funnelSteps.map(s => s.reachedCount) || [1]));

  return (
    <div className="grid grid-cols-12 gap-4 sm:gap-6 pb-8 w-full min-w-0">
      {/* KPI SUMMARY CARDS */}
      <BentoBox colSpan="col-span-12 sm:col-span-4 md:col-span-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Học viên trong Phễu</span>
          <Users className="w-4 h-4 text-blue-500" />
        </div>
        <div className="text-3xl sm:text-4xl font-black text-slate-800 dark:text-white truncate">
          {analytics?.totalLearnersAnalyzed ?? users.filter(u => u.role !== 'ROLE_ADMIN').length}
        </div>
        <div className="text-xs text-slate-500 mt-2 truncate">
          Học viên tham gia lộ trình Cột mốc
        </div>
      </BentoBox>

      <BentoBox colSpan="col-span-12 sm:col-span-4 md:col-span-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Tỷ lệ Giữ chân TB</span>
          <TrendingUp className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 truncate">
          {analytics?.avgFunnelRetention ?? 0}%
        </div>
        <div className="text-xs text-slate-500 mt-2 truncate">
          Duy trì qua {milestones.length} cột mốc
        </div>
      </BentoBox>

      <BentoBox colSpan="col-span-12 sm:col-span-4 md:col-span-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-red-500">Điểm nghẽn Rơi rụng</span>
          <AlertTriangle className="w-4 h-4 text-red-500" />
        </div>
        <div className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-white truncate" title={analytics?.bottleneckMilestoneTitle}>
          {analytics?.bottleneckMilestoneTitle || 'Đang phân tích'}
        </div>
        <div className="text-xs text-red-600 dark:text-red-400 font-semibold mt-2 flex items-center gap-1 truncate">
          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
          Rơi rụng cao nhất: -{analytics?.bottleneckDropOffRate ?? 0}%
        </div>
      </BentoBox>

      {/* 1. BIỂU ĐỒ PHỄU RƠI RỤNG (DROP-OFF FUNNEL) QUA CÁC MỐC */}
      <BentoBox colSpan="col-span-12">
        <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-2xl font-bold text-slate-800 dark:text-white">
                Biểu đồ Phễu Rơi Rụng (Drop-off Funnel)
              </h2>
              <Badge className="bg-red-50 text-red-600 border border-red-200 dark:bg-red-900/20 dark:text-red-400 text-[10px] sm:text-xs">
                Funnel
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Theo dõi số lượng học viên tiếp cận và hoàn thành tại từng cột mốc
            </p>
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={funnelStageFilter}
              onChange={e => setFunnelStageFilter(e.target.value)}
              className="w-full sm:w-auto h-9 sm:h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="ALL">Tất cả Chặng học ({stages.length})</option>
              {stages.map(s => (
                <option key={s.id} value={s.id}>
                  {s.title || s.id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {funnelSteps.map((step, index) => {
            const reachedWidthPct = Math.max(6, Math.round((step.reachedCount / maxReached) * 100));
            const completedWidthPct = Math.max(4, Math.round((step.completedCount / maxReached) * 100));
            const targetMilestone = milestones.find(m => m.id === step.milestoneId);

            return (
              <div
                key={step.milestoneId}
                className={`p-3 sm:p-4 rounded-2xl border transition-colors w-full min-w-0 ${
                  step.isBottleneck
                    ? 'bg-red-50/40 dark:bg-red-950/20 border-red-200 dark:border-red-800/70'
                    : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-2.5 w-full min-w-0">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[11px] sm:text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                      #{index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 dark:text-white text-xs sm:text-sm flex items-center gap-1.5 flex-wrap">
                        <span className="truncate max-w-[200px] sm:max-w-none">{step.milestoneTitle}</span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">({step.milestoneId})</span>
                        {step.isBottleneck && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 shrink-0">
                            <AlertTriangle className="w-3 h-3" /> Điểm nghẽn
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Chặng: <span className="font-semibold text-slate-600 dark:text-slate-300">{step.stageTitle}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-800">
                    <div className="text-left sm:text-right min-w-0">
                      <div className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">
                        Tiếp cận: <span className="text-blue-600 dark:text-blue-400">{step.reachedCount}</span> • Hoàn thành:{' '}
                        <span className="text-emerald-600 dark:text-emerald-400">{step.completedCount}</span>
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-slate-500 flex items-center sm:justify-end gap-1.5 mt-0.5">
                        <span>Giữ chân: <strong>{step.retentionRate}%</strong></span>
                        <span className={step.dropOffRate >= 15 ? 'text-red-600 font-bold' : 'text-amber-600 font-semibold'}>
                          • Rơi rụng: -{step.dropOffRate}%
                        </span>
                      </div>
                    </div>

                    {targetMilestone && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onEditMilestone(targetMilestone)}
                        className="h-7 sm:h-8 px-2 sm:px-2.5 text-[11px] sm:text-xs rounded-xl border-slate-200 dark:border-slate-700 hover:text-red-600 cursor-pointer shrink-0"
                        title="Cân bằng Gameplay"
                      >
                        <Settings className="w-3 h-3 sm:w-3.5 sm:h-3.5 mr-1" /> Cân bằng
                      </Button>
                    )}
                  </div>
                </div>

                {/* THANH PHỄU KÉP: TIẾP CẬN (NỀN XANH NHẠT) & HOÀN THÀNH (THANH ĐẬM) */}
                <div className="w-full h-4 sm:h-5 bg-slate-200/70 dark:bg-slate-900 rounded-full overflow-hidden relative">
                  <div
                    style={{ width: `${reachedWidthPct}%` }}
                    className="h-full bg-blue-500/25 dark:bg-blue-400/25 rounded-full transition-all duration-500"
                    title={`Tiếp cận: ${step.reachedCount} học viên (${step.retentionRate}%)`}
                  />
                  <div
                    style={{ width: `${completedWidthPct}%` }}
                    className={`absolute top-0 left-0 h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2 text-[9px] sm:text-[10px] font-extrabold text-white ${
                      step.isBottleneck
                        ? 'bg-gradient-to-r from-red-600 to-orange-500'
                        : 'bg-gradient-to-r from-emerald-600 to-teal-500'
                    }`}
                    title={`Hoàn thành: ${step.completedCount} học viên`}
                  >
                    {completedWidthPct >= 12 ? `${step.retentionRate}%` : ''}
                  </div>
                </div>
              </div>
            );
          })}

          {funnelSteps.length === 0 && (
            <div className="text-center py-8 text-slate-500 text-xs sm:text-sm">
              Không có cột mốc nào thuộc chặng đã chọn.
            </div>
          )}
        </div>
      </BentoBox>

      {/* 2. BÁO CÁO TOP TỪ VỰNG & KANJI "TỬ THẦN" (HAY LÀM SAI NHẤT) */}
      <KillerKnowledgePanel analytics={analytics} onOpenContentModal={onOpenContentModal} />
    </div>
  );
};

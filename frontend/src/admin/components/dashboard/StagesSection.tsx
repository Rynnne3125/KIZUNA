import React from 'react';
import { motion } from 'framer-motion';
import { Plus, Settings } from 'lucide-react';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { Stage, Milestone } from '../../types/adminTypes';
import { BentoBox } from './BentoBox';

export interface StagesSectionProps {
  stages: Stage[];
  milestones: Milestone[];
  onAddStage: () => void;
  onEditStage: (stage: Stage) => void;
  onViewStageMilestones: (stageId: string) => void;
}

export const StagesSection: React.FC<StagesSectionProps> = ({
  stages,
  milestones,
  onAddStage,
  onEditStage,
  onViewStageMilestones
}) => (
  <BentoBox colSpan="col-span-12">
    <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Quản lý Chặng học (Stages)</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Quản lý lộ trình học tổng thể, màu sắc chủ đề và thứ tự các chặng (Tổng: {stages.length} chặng)
        </p>
      </div>
      <Button
        onClick={onAddStage}
        className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs shadow-emerald-600/20 cursor-pointer"
      >
        <Plus className="w-4 h-4 mr-1.5" /> Thêm Chặng mới
      </Button>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {stages.map((stage, idx) => {
        const colors = stage.colorGradient || [stage.themeColor || '#ef4444', '#f97316'];
        const stageMilestoneCount = milestones.filter(m => (m.stageId || m.stage_id) === stage.id).length;
        return (
          <motion.div
            key={stage.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:border-red-300 dark:hover:border-red-700 transition flex flex-col justify-between"
          >
            <div>
              <div className="h-2.5 w-full" style={{ background: `linear-gradient(to right, ${colors[0]}, ${colors[1] || colors[0]})` }}></div>
              <div className="p-5">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <h3 className="font-bold text-lg text-slate-800 dark:text-white">
                    {stage.title || `Chặng ${stage.order_index || stage.orderIndex}`}
                  </h3>
                  <Badge variant="secondary" className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                    Thứ tự: {stage.order_index || stage.orderIndex || idx + 1}
                  </Badge>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 line-clamp-2">
                  {stage.description || 'Chưa có mô tả cho chặng học này.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-md font-mono">
                    ID: {stage.id}
                  </span>
                  <span className="text-xs px-2.5 py-1 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-md font-semibold">
                    {stageMilestoneCount} cột mốc
                  </span>
                  {stage.jlptLevel && (
                    <span className="text-xs px-2.5 py-1 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 rounded-md font-semibold">
                      {stage.jlptLevel}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/40 dark:bg-slate-800/20">
              <button
                type="button"
                onClick={() => onViewStageMilestones(stage.id)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
              >
                Xem các mốc ({stageMilestoneCount})
              </button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEditStage(stage)}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer font-bold"
              >
                <Settings className="w-3.5 h-3.5 mr-1.5" />
                Chỉnh sửa
              </Button>
            </div>
          </motion.div>
        );
      })}
    </div>
  </BentoBox>
);

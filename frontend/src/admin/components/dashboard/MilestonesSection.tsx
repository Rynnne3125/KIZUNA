import React, { useState } from 'react';
import { Search, Plus, Settings, Eye, EyeOff } from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/admin/components/ui/table';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { Stage, Milestone } from '../../types/adminTypes';
import { BentoBox } from './BentoBox';

export interface MilestonesSectionProps {
  stages: Stage[];
  milestones: Milestone[];
  stageFilter: string;
  onStageFilterChange: (stageId: string) => void;
  onAddMilestone: () => void;
  onEditMilestone: (milestone: Milestone) => void;
  onToggleActive: (milestone: Milestone) => void;
}

export const MilestonesSection: React.FC<MilestonesSectionProps> = ({
  stages,
  milestones,
  stageFilter,
  onStageFilterChange,
  onAddMilestone,
  onEditMilestone,
  onToggleActive
}) => {
  const [milestoneSearch, setMilestoneSearch] = useState('');

  const filteredMilestones = milestones.filter(m => {
    const mStage = m.stageId || m.stage_id || '';
    const matchesStage = stageFilter === 'ALL' || mStage === stageFilter;
    const matchesQuery =
      !milestoneSearch.trim() ||
      (m.title || '').toLowerCase().includes(milestoneSearch.toLowerCase()) ||
      (m.id || '').toLowerCase().includes(milestoneSearch.toLowerCase()) ||
      (m.communicationContext || '').toLowerCase().includes(milestoneSearch.toLowerCase());
    return matchesStage && matchesQuery;
  });

  return (
    <BentoBox colSpan="col-span-12">
      <div className="mb-5 sm:mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white">Quản lý Cột mốc (Milestones)</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Cấu hình bài học, Bật/Tắt hiển thị, Cân bằng Gameplay, Whitelist và 4 Quests ({filteredMilestones.length}/{milestones.length} mốc)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Tìm tiêu đề, ID mốc..."
              value={milestoneSearch}
              onChange={e => setMilestoneSearch(e.target.value)}
              className="pl-9 w-full sm:w-[210px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          <select
            value={stageFilter}
            onChange={e => onStageFilterChange(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 w-full sm:w-auto"
          >
            <option value="ALL">Tất cả Chặng ({stages.length})</option>
            {stages.map(s => (
              <option key={s.id} value={s.id}>
                {s.title || s.id}
              </option>
            ))}
          </select>

          <Button
            onClick={onAddMilestone}
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs shadow-emerald-600/20 cursor-pointer h-10 w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Thêm Cột mốc
          </Button>
        </div>
      </div>

      {/* MOBILE-FIRST CARD LIST (< md) */}
      <div className="block md:hidden space-y-3">
        {filteredMilestones.map(m => {
          const isActive = m.isActive !== false && m.active !== false;
          return (
            <div
              key={m.id}
              onClick={() => onEditMilestone(m)}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2.5 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                    {m.title || `Cột mốc ${m.order_index || m.orderIndex}`}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                    {m.id} • {m.stage_id || m.stageId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    onToggleActive(m);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  {isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  {isActive ? 'Bật' : 'Ẩn'}
                </button>
              </div>

              {m.communicationContext && (
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{m.communicationContext}</p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px] border-orange-200 text-orange-600 bg-orange-50">
                    {m.xpReward ?? 50} XP
                  </Badge>
                  <Badge variant="outline" className="text-[10px] border-emerald-200 text-emerald-700 bg-emerald-50">
                    {m.activePointsReward ?? 70} AP
                  </Badge>
                </div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <Settings className="w-3.5 h-3.5" /> Cấu hình
                </span>
              </div>
            </div>
          );
        })}
        {filteredMilestones.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
            Không tìm thấy cột mốc nào phù hợp
          </div>
        )}
      </div>

      {/* DESKTOP TABLE (>= md) */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
        <Table className="min-w-[700px]">
          <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
            <TableRow>
              <TableHead className="pl-6">Tiêu đề & Mã Mốc</TableHead>
              <TableHead>Chặng / Bối cảnh giao tiếp</TableHead>
              <TableHead>Thưởng Gameplay & Mở khóa</TableHead>
              <TableHead>Hiển thị (`isActive`)</TableHead>
              <TableHead className="text-right pr-6">Quản trị Mốc</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredMilestones.map(m => {
              const isActive = m.isActive !== false && m.active !== false;
              return (
                <TableRow
                  key={m.id}
                  onClick={() => onEditMilestone(m)}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <TableCell className="pl-6 font-medium text-slate-800 dark:text-white">
                    <div className="font-bold">{m.title || `Cột mốc ${m.order_index || m.orderIndex}`}</div>
                    <div className="text-xs text-slate-400 font-normal flex items-center gap-2 mt-0.5">
                      <span className="font-mono">ID: {m.id}</span>
                      {m.nejUnit && <span>• {m.nejUnit}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">{m.stage_id || m.stageId}</div>
                    <div className="text-xs text-slate-400 max-w-xs truncate">{m.communicationContext || 'Chưa cập nhật ngữ cảnh'}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="border-orange-200 text-orange-600 bg-orange-50 dark:bg-orange-500/10 dark:text-orange-400">
                        {m.xpReward ?? 50} XP
                      </Badge>
                      <Badge variant="outline" className="border-emerald-200 text-emerald-700 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400">
                        {m.activePointsReward ?? 70} AP
                      </Badge>
                    </div>
                    {m.prerequisiteMilestoneId && (
                      <div className="text-[11px] text-slate-400 mt-1">
                        Yêu cầu xong: <span className="font-mono font-semibold">{m.prerequisiteMilestoneId}</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell onClick={e => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onToggleActive(m)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                      }`}
                      title="Bấm để Bật / Tắt hiển thị cột mốc trên bản đồ học viên"
                    >
                      {isActive ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{isActive ? 'Đang bật' : 'Đang ẩn'}</span>
                    </button>
                  </TableCell>
                  <TableCell className="text-right pr-6" onClick={e => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEditMilestone(m)}
                      className="text-slate-600 dark:text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer font-semibold"
                      title="Cấu hình Cân bằng Gameplay, Whitelist & 4 Quests"
                    >
                      <Settings className="w-4 h-4 mr-1.5" />
                      Cấu hình
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {filteredMilestones.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                  Không tìm thấy cột mốc nào phù hợp
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </BentoBox>
  );
};

import React, { useState } from 'react';
import { Search, Plus, Settings, Upload } from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/admin/components/ui/table';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { JlptExam } from '../../types/adminTypes';
import { BentoBox } from './BentoBox';
import { PaginationControls } from './PaginationControls';
import { matchesJlptLevel } from './dashboardHelpers';

export interface ExamsSectionProps {
  exams: JlptExam[];
  onOpenContentModal: (item: JlptExam | null) => void;
  onInspectExam: (exam: JlptExam) => void;
  onOpenDocxImport: () => void;
}

export const ExamsSection: React.FC<ExamsSectionProps> = ({
  exams,
  onOpenContentModal,
  onInspectExam,
  onOpenDocxImport
}) => {
  const [examSearch, setExamSearch] = useState('');
  const [examLevelFilter, setExamLevelFilter] = useState<string>('ALL');
  const [examPage, setExamPage] = useState(1);

  const PAGE_SIZE = 12;
  const q = examSearch.trim().toLowerCase();
  const filtered = exams.filter(e => {
    const matchLvl = matchesJlptLevel(e, examLevelFilter);
    const matchQuery =
      !q ||
      String(e.label || e.title || e.id || '').toLowerCase().includes(q) ||
      String(e.level || '').toLowerCase().includes(q);
    return matchLvl && matchQuery;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(examPage, totalPages);
  const pagedItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <BentoBox colSpan="col-span-12">
      <div className="mb-5 sm:mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white">Đề thi JLPT</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Quản lý kho đề thi ({filtered.length}/{exams.length} đề)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Tìm tên hoặc mã đề thi..."
              value={examSearch}
              onChange={e => {
                setExamSearch(e.target.value);
                setExamPage(1);
              }}
              className="pl-9 w-full sm:w-[220px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          <select
            value={examLevelFilter}
            onChange={e => {
              setExamLevelFilter(e.target.value);
              setExamPage(1);
            }}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 w-full sm:w-auto"
          >
            <option value="ALL">Mọi cấp độ (N5-N1)</option>
            <option value="N5">JLPT N5</option>
            <option value="N4">JLPT N4</option>
            <option value="N3">JLPT N3</option>
            <option value="N2">JLPT N2</option>
            <option value="N1">JLPT N1</option>
          </select>

          <Button
            variant="outline"
            onClick={onOpenDocxImport}
            className="border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-xl cursor-pointer h-10 w-full sm:w-auto font-bold"
          >
            <Upload className="w-4 h-4 mr-1.5" /> Tải lên đề (.docx)
          </Button>

          <Button
            onClick={() => onOpenContentModal(null)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs shadow-emerald-600/20 cursor-pointer h-10 w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Thêm Đề thi
          </Button>
        </div>
      </div>

      {/* MOBILE-FIRST CARD LIST (< md) */}
      <div className="block md:hidden space-y-2.5">
        {pagedItems.map(e => (
          <div
            key={e.id}
            onClick={() => onInspectExam(e)}
            className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                  {e.label || e.title || e.id}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {e.id} {e.year ? `• Kỳ ${e.month || 7}/${e.year}` : ''}
                </div>
              </div>
              <Badge className="bg-red-50 text-red-600 border border-red-200 shrink-0 text-[10px]">
                {e.level || 'N/A'}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              <span>⏱ {e.durationMinutes ? `${e.durationMinutes} phút` : 'N/A'}</span>
              <span className="font-semibold">
                {e.totalQuestions || e.questionCount || 0} câu
                {e.explanationCount !== undefined ? ` (${e.explanationCount} giải thích)` : ''}
              </span>
            </div>
          </div>
        ))}
        {pagedItems.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
            Không tìm thấy đề thi nào phù hợp
          </div>
        )}
      </div>

      {/* DESKTOP TABLE (>= md) */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
        <Table className="min-w-[700px]">
          <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
            <TableRow>
              <TableHead className="pl-6">Tên đề thi</TableHead>
              <TableHead>Cấp độ</TableHead>
              <TableHead>Thời gian</TableHead>
              <TableHead>Số câu hỏi</TableHead>
              <TableHead className="text-right pr-6">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagedItems.map(e => (
              <TableRow
                key={e.id}
                onClick={() => onInspectExam(e)}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <TableCell className="pl-6 font-bold text-slate-800 dark:text-white">
                  {e.label || e.title || e.id}
                  <div className="text-[11px] font-mono font-normal text-slate-400">
                    ID: {e.id} {e.year ? `• Kỳ ${e.month || 7}/${e.year}` : ''}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className="bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400 hover:bg-red-100 border border-red-200 dark:border-red-800">{e.level || 'N/A'}</Badge>
                </TableCell>
                <TableCell className="text-slate-600 dark:text-slate-300">{e.durationMinutes ? `${e.durationMinutes} phút` : 'N/A'}</TableCell>
                <TableCell className="text-slate-600 dark:text-slate-300">
                  <div>{e.totalQuestions || e.questionCount || 0} câu</div>
                  {e.explanationCount !== undefined && (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      {e.explanationCount} câu có giải thích
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right pr-6" onClick={ev => ev.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onInspectExam(e)}
                    className="text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 mr-1 cursor-pointer font-semibold"
                    title="Mở xem bài làm & chỉnh sửa trực tiếp đề thi"
                  >
                    Chi tiết
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onOpenContentModal(e)}
                    className="text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                    title="Sửa nhanh thông tin tổng quan đề thi"
                  >
                    <Settings className="w-4 h-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {pagedItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                  Không tìm thấy đề thi nào phù hợp
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <PaginationControls currentPage={safePage} totalItems={filtered.length} pageSize={PAGE_SIZE} onPageChange={setExamPage} />
    </BentoBox>
  );
};

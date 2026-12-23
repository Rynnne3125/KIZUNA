import React, { useState } from 'react';
import { Search, Plus, Settings, Upload, Download } from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/admin/components/ui/table';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { GrammarItem } from '../../types/adminTypes';
import { exportItemsToCsv } from '../BulkCsvImportModal';
import { BentoBox } from './BentoBox';
import { PaginationControls } from './PaginationControls';
import { matchesJlptLevel } from './dashboardHelpers';

export interface GrammarSectionProps {
  grammar: GrammarItem[];
  onOpenContentModal: (item: GrammarItem | null) => void;
  onOpenBulkCsv: () => void;
}

export const GrammarSection: React.FC<GrammarSectionProps> = ({ grammar, onOpenContentModal, onOpenBulkCsv }) => {
  const [grammarSearch, setGrammarSearch] = useState('');
  const [grammarLevelFilter, setGrammarLevelFilter] = useState<string>('ALL');
  const [grammarPage, setGrammarPage] = useState(1);

  const PAGE_SIZE = 15;
  const q = grammarSearch.trim().toLowerCase();
  const filtered = grammar.filter(g => {
    const matchLvl = matchesJlptLevel(g, grammarLevelFilter);
    const matchQuery =
      !q ||
      String(g.pattern || g.title || '').toLowerCase().includes(q) ||
      String(g.titleVi || g.meaning || g.explanation || '').toLowerCase().includes(q) ||
      String(g.id || '').toLowerCase().includes(q);
    return matchLvl && matchQuery;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(grammarPage, totalPages);
  const pagedItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <BentoBox colSpan="col-span-12">
      <div className="mb-5 sm:mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white">Ngữ pháp</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Quản lý cấu trúc ngữ pháp ({filtered.length}/{grammar.length} mẫu câu)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Tìm mẫu câu, ý nghĩa..."
              value={grammarSearch}
              onChange={e => {
                setGrammarSearch(e.target.value);
                setGrammarPage(1);
              }}
              className="pl-9 w-full sm:w-[220px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          <select
            value={grammarLevelFilter}
            onChange={e => {
              setGrammarLevelFilter(e.target.value);
              setGrammarPage(1);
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
            onClick={onOpenBulkCsv}
            className="rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 cursor-pointer h-10 w-full sm:w-auto"
          >
            <Upload className="w-4 h-4 mr-1.5" /> Nhập CSV
          </Button>

          <Button
            variant="outline"
            onClick={() => exportItemsToCsv('grammar', filtered)}
            className="rounded-xl cursor-pointer h-10 w-full sm:w-auto"
            title="Xuất danh sách ngữ pháp đang lọc ra file CSV"
          >
            <Download className="w-4 h-4 mr-1.5" /> Xuất CSV
          </Button>

          <Button
            onClick={() => onOpenContentModal(null)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs shadow-emerald-600/20 cursor-pointer h-10 w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Thêm ngữ pháp
          </Button>
        </div>
      </div>

      {/* MOBILE-FIRST CARD LIST (< md) */}
      <div className="block md:hidden space-y-2.5">
        {pagedItems.map(g => (
          <div
            key={g.id}
            onClick={() => onOpenContentModal(g)}
            className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer space-y-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                {g.pattern || g.title}
              </div>
              <Badge variant="outline" className="text-[10px] shrink-0 border-purple-200 text-purple-600 bg-purple-50">
                {g.level || g.jlptLevel || 'N/A'}
              </Badge>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
              {g.titleVi || g.meaning || g.explanation}
            </div>
            <div className="text-[10px] font-mono text-slate-400">ID: {g.id}</div>
          </div>
        ))}
        {pagedItems.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
            Không tìm thấy cấu trúc ngữ pháp nào phù hợp
          </div>
        )}
      </div>

      {/* DESKTOP TABLE (>= md) */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
        <Table className="min-w-[700px]">
          <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
            <TableRow>
              <TableHead className="pl-6">Mẫu câu</TableHead>
              <TableHead>Ý nghĩa & Giải thích</TableHead>
              <TableHead>Cấp độ</TableHead>
              <TableHead className="text-right pr-6">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagedItems.map(g => (
              <TableRow
                key={g.id}
                onClick={() => onOpenContentModal(g)}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <TableCell className="pl-6 font-bold text-slate-800 dark:text-white">
                  {g.pattern || g.title}
                  <div className="text-[11px] font-mono font-normal text-slate-400">ID: {g.id}</div>
                </TableCell>
                <TableCell className="text-slate-600 dark:text-slate-300 max-w-md truncate">
                  {g.titleVi || g.meaning || g.explanation}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="border-purple-200 text-purple-600 bg-purple-50 dark:bg-purple-500/10 dark:text-purple-400">
                    {g.level || g.jlptLevel || 'N/A'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right pr-6" onClick={e => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onOpenContentModal(g)}
                    className="text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                    title="Sửa / Xóa ngữ pháp"
                  >
                    <Settings className="w-4 h-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {pagedItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-slate-500">
                  Không tìm thấy cấu trúc ngữ pháp nào phù hợp
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <PaginationControls currentPage={safePage} totalItems={filtered.length} pageSize={PAGE_SIZE} onPageChange={setGrammarPage} />
    </BentoBox>
  );
};

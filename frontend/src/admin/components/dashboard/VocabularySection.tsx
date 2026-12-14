import React, { useState } from 'react';
import { Search, Plus, Settings, Upload, Download } from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/admin/components/ui/table';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { VocabularyItem } from '../../types/adminTypes';
import { exportItemsToCsv } from '../BulkCsvImportModal';
import { BentoBox } from './BentoBox';
import { PaginationControls } from './PaginationControls';
import { matchesJlptLevel } from './dashboardHelpers';

export interface VocabularySectionProps {
  vocabulary: VocabularyItem[];
  onOpenContentModal: (item: VocabularyItem | null) => void;
  onOpenBulkCsv: () => void;
}

export const VocabularySection: React.FC<VocabularySectionProps> = ({
  vocabulary,
  onOpenContentModal,
  onOpenBulkCsv
}) => {
  const [vocabSearch, setVocabSearch] = useState('');
  const [vocabLevelFilter, setVocabLevelFilter] = useState<string>('ALL');
  const [vocabPage, setVocabPage] = useState(1);

  const PAGE_SIZE = 15;
  const q = vocabSearch.trim().toLowerCase();
  const filtered = vocabulary.filter(v => {
    const matchLvl = matchesJlptLevel(v, vocabLevelFilter);
    const matchQuery =
      !q ||
      String(v.term || v.kanji || '').toLowerCase().includes(q) ||
      String(v.reading || v.kana || '').toLowerCase().includes(q) ||
      String(v.vietnameseMeaning || v.meaning || '').toLowerCase().includes(q) ||
      String(v.id || '').toLowerCase().includes(q);
    return matchLvl && matchQuery;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(vocabPage, totalPages);
  const pagedItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <BentoBox colSpan="col-span-12">
      <div className="mb-5 sm:mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white">Kho Từ vựng</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Quản lý từ vựng, kanji, nghĩa tiếng Việt ({filtered.length}/{vocabulary.length} từ)
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          <div className="relative col-span-2 sm:flex-none">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Tìm từ vựng, kana, nghĩa..."
              value={vocabSearch}
              onChange={e => {
                setVocabSearch(e.target.value);
                setVocabPage(1);
              }}
              className="pl-9 w-full sm:w-[220px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          <select
            value={vocabLevelFilter}
            onChange={e => {
              setVocabLevelFilter(e.target.value);
              setVocabPage(1);
            }}
            className="col-span-2 sm:col-span-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 w-full sm:w-auto"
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
            className="rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 cursor-pointer h-10"
          >
            <Upload className="w-4 h-4 mr-1.5" /> Nhập CSV
          </Button>

          <Button
            variant="outline"
            onClick={() => exportItemsToCsv('vocabulary', filtered)}
            className="rounded-xl cursor-pointer h-10"
            title="Xuất danh sách từ vựng đang lọc ra file CSV"
          >
            <Download className="w-4 h-4 mr-1.5" /> Xuất CSV
          </Button>

          <Button
            onClick={() => onOpenContentModal(null)}
            className="col-span-2 sm:col-span-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs shadow-emerald-600/20 cursor-pointer h-10"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Thêm từ mới
          </Button>
        </div>
      </div>

      {/* MOBILE-FIRST CARD LIST (< md) */}
      <div className="block md:hidden space-y-2.5">
        {pagedItems.map(v => (
          <div
            key={v.id}
            onClick={() => onOpenContentModal(v)}
            className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer space-y-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                  {v.term || v.kanji}
                </div>
                <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  {v.reading || v.kana}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {(v.level || v.jlptLevel) && (
                  <Badge variant="outline" className="text-[10px] border-red-200 text-red-600 bg-red-50">
                    {v.level || v.jlptLevel}
                  </Badge>
                )}
                <Badge variant="secondary" className="text-[10px] bg-blue-50 text-blue-600">
                  {v.wordType || 'N/A'}
                </Badge>
              </div>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
              {v.vietnameseMeaning || v.meaning}
            </div>
          </div>
        ))}
        {pagedItems.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
            Không tìm thấy từ vựng nào phù hợp
          </div>
        )}
      </div>

      {/* DESKTOP TABLE (>= md) */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
        <Table className="min-w-[700px]">
          <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
            <TableRow>
              <TableHead className="pl-6">Từ (Kanji)</TableHead>
              <TableHead>Cách đọc (Kana)</TableHead>
              <TableHead>Nghĩa Tiếng Việt</TableHead>
              <TableHead>Cấp độ & Loại từ</TableHead>
              <TableHead className="text-right pr-6">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagedItems.map(v => (
              <TableRow
                key={v.id}
                onClick={() => onOpenContentModal(v)}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <TableCell className="pl-6 font-bold text-lg text-slate-800 dark:text-white">
                  {v.term || v.kanji}
                  <div className="text-[11px] font-mono font-normal text-slate-400">ID: {v.id}</div>
                </TableCell>
                <TableCell className="text-slate-600 dark:text-slate-300">{v.reading || v.kana}</TableCell>
                <TableCell className="text-slate-600 dark:text-slate-300 max-w-xs truncate">
                  {v.vietnameseMeaning || v.meaning}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(v.level || v.jlptLevel) && (
                      <Badge variant="outline" className="border-red-200 text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-400">
                        {v.level || v.jlptLevel}
                      </Badge>
                    )}
                    <Badge variant="secondary" className="bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400">
                      {v.wordType || 'N/A'}
                    </Badge>
                  </div>
                </TableCell>
                <TableCell className="text-right pr-6" onClick={e => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onOpenContentModal(v)}
                    className="text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                    title="Sửa / Xóa từ vựng"
                  >
                    <Settings className="w-4 h-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {pagedItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                  Không tìm thấy từ vựng nào phù hợp
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <PaginationControls currentPage={safePage} totalItems={filtered.length} pageSize={PAGE_SIZE} onPageChange={setVocabPage} />
    </BentoBox>
  );
};

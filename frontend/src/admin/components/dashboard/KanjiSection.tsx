import React, { useState } from 'react';
import { Search, Plus, Settings, Upload, Download } from 'lucide-react';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { KanjiDictionary } from '../../types/adminTypes';
import { exportItemsToCsv } from '../BulkCsvImportModal';
import { BentoBox } from './BentoBox';
import { PaginationControls } from './PaginationControls';
import { matchesJlptLevel } from './dashboardHelpers';

export interface KanjiSectionProps {
  kanji: KanjiDictionary[];
  onOpenContentModal: (item: KanjiDictionary | null) => void;
  onOpenBulkCsv: () => void;
}

export const KanjiSection: React.FC<KanjiSectionProps> = ({
  kanji,
  onOpenContentModal,
  onOpenBulkCsv
}) => {
  const [kanjiSearch, setKanjiSearch] = useState('');
  const [kanjiLevelFilter, setKanjiLevelFilter] = useState<string>('ALL');
  const [kanjiPage, setKanjiPage] = useState(1);

  const PAGE_SIZE = 24;
  const q = kanjiSearch.trim().toLowerCase();
  const filtered = kanji.filter(k => {
    const matchLvl = matchesJlptLevel(k, kanjiLevelFilter);
    const matchQuery =
      !q ||
      String(k.kanji || k.id || '').toLowerCase().includes(q) ||
      String(k.sinoVietnamese || k.hanviet || '').toLowerCase().includes(q) ||
      String(k.vietnameseMeaning || k.meaning || '').toLowerCase().includes(q) ||
      String(k.onyomi || '').toLowerCase().includes(q) ||
      String(k.kunyomi || '').toLowerCase().includes(q);
    return matchLvl && matchQuery;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(kanjiPage, totalPages);
  const pagedItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <BentoBox colSpan="col-span-12">
      <div className="mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Từ điển Kanji</h2>
          <p className="text-slate-500 dark:text-slate-400">
            Quản lý Hán tự ({filtered.length}/{kanji.length} chữ)
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          <div className="relative col-span-2 sm:flex-none">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Tìm Hán tự, âm Hán Việt, nghĩa..."
              value={kanjiSearch}
              onChange={e => {
                setKanjiSearch(e.target.value);
                setKanjiPage(1);
              }}
              className="pl-9 w-full sm:w-[230px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          <select
            value={kanjiLevelFilter}
            onChange={e => {
              setKanjiLevelFilter(e.target.value);
              setKanjiPage(1);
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
            onClick={() => exportItemsToCsv('kanji', filtered)}
            className="rounded-xl cursor-pointer h-10"
            title="Xuất danh sách Kanji đang lọc ra file CSV"
          >
            <Download className="w-4 h-4 mr-1.5" /> Xuất CSV
          </Button>

          <Button
            onClick={() => onOpenContentModal(null)}
            className="col-span-2 sm:col-span-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs shadow-emerald-600/20 cursor-pointer h-10"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Thêm Kanji
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {pagedItems.map(k => (
          <div
            key={k.id}
            onClick={() => onOpenContentModal(k)}
            className="group relative bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-xs hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors cursor-pointer"
          >
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onOpenContentModal(k);
              }}
              className="absolute top-2.5 right-2.5 p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Sửa / Xóa Kanji"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            {(k.level || k.jlptLevel) && (
              <span className="absolute top-2.5 left-2.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 border border-emerald-100 dark:border-slate-700">
                {k.level || k.jlptLevel}
              </span>
            )}
            <div className="text-4xl font-serif text-slate-800 dark:text-white mb-2 mt-2">{k.kanji || k.id}</div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mb-1 uppercase tracking-wider">{k.sinoVietnamese || k.hanviet || 'N/A'}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{k.vietnameseMeaning || k.meaning || 'N/A'}</div>
          </div>
        ))}
        {pagedItems.length === 0 && (
          <div className="col-span-full text-center py-8 text-slate-500 text-sm">
            Không tìm thấy chữ Kanji nào phù hợp
          </div>
        )}
      </div>

      <PaginationControls currentPage={safePage} totalItems={filtered.length} pageSize={PAGE_SIZE} onPageChange={setKanjiPage} />
    </BentoBox>
  );
};

import React, { useState } from 'react';
import { BookOpen, CheckCircle, FileText, Settings, Skull } from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/admin/components/ui/table';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { LearningAnalyticsData } from '../../types/adminTypes';
import { DEMO_KILLER_KANJI, DEMO_KILLER_VOCABULARY } from '../../data/demoKillerPreview';
import { ContentKind } from '../ContentEditorModal';
import { BentoBox } from './BentoBox';

const ALLOW_DEMO_PREVIEW =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_ANALYTICS === 'true';

export interface KillerKnowledgePanelProps {
  analytics: LearningAnalyticsData | null;
  onOpenContentModal: (kind: ContentKind, item: any) => void;
}

export const KillerKnowledgePanel: React.FC<KillerKnowledgePanelProps> = ({
  analytics,
  onOpenContentModal
}) => {
  const [killerLevelFilter, setKillerLevelFilter] = useState<string>('ALL');
  const [killerTab, setKillerTab] = useState<'ALL' | 'VOCABULARY' | 'KANJI'>('ALL');
  const [showDemoPreview, setShowDemoPreview] = useState<boolean>(false);

  const hasRealData =
    (analytics?.killerVocabulary?.length || 0) > 0 || (analytics?.killerKanji?.length || 0) > 0;
  const usingDemoPreview = !hasRealData && ALLOW_DEMO_PREVIEW && showDemoPreview;
  const sourceVocab = usingDemoPreview ? DEMO_KILLER_VOCABULARY : (analytics?.killerVocabulary || []);
  const sourceKanji = usingDemoPreview ? DEMO_KILLER_KANJI : (analytics?.killerKanji || []);

  const filteredKillerVocab = sourceVocab.filter(v =>
    killerLevelFilter === 'ALL' ? true : v.level.includes(killerLevelFilter)
  );

  const filteredKillerKanji = sourceKanji.filter(k =>
    killerLevelFilter === 'ALL' ? true : k.level.includes(killerLevelFilter)
  );

  return (
    <BentoBox colSpan="col-span-12">
      <div className="mb-4 sm:mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Skull className="w-5 h-5 sm:w-6 sm:h-6 text-red-600 shrink-0" />
            <h2 className="text-lg sm:text-2xl font-bold text-slate-800 dark:text-white">
              Báo cáo Top Từ vựng & Kanji "Tử thần"
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
            <span>
              {usingDemoPreview
                ? 'Dữ liệu minh họa phục vụ demo cục bộ (không ghi vào Firestore)'
                : 'Các mục có tỷ lệ làm sai cao nhất từ dữ liệu SRS thực tế'}
            </span>
            {usingDemoPreview && (
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 text-[10px]">
                Dữ liệu minh họa
              </Badge>
            )}
          </p>
        </div>

        {(hasRealData || usingDemoPreview) && (
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 w-full sm:w-auto justify-between sm:justify-start">
              <button
                type="button"
                onClick={() => setKillerTab('ALL')}
                className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
                  killerTab === 'ALL'
                    ? 'bg-white dark:bg-slate-900 text-red-600 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setKillerTab('VOCABULARY')}
                className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
                  killerTab === 'VOCABULARY'
                    ? 'bg-white dark:bg-slate-900 text-red-600 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Từ vựng ({filteredKillerVocab.length})
              </button>
              <button
                type="button"
                onClick={() => setKillerTab('KANJI')}
                className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
                  killerTab === 'KANJI'
                    ? 'bg-white dark:bg-slate-900 text-red-600 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Kanji ({filteredKillerKanji.length})
              </button>
            </div>

            <select
              value={killerLevelFilter}
              onChange={e => setKillerLevelFilter(e.target.value)}
              className="w-full sm:w-auto h-9 sm:h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="ALL">Mọi cấp độ (N5-N1)</option>
              <option value="N5">JLPT N5</option>
              <option value="N4">JLPT N4</option>
              <option value="N3">JLPT N3</option>
              <option value="N2">JLPT N2</option>
              <option value="N1">JLPT N1</option>
            </select>
            {usingDemoPreview && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDemoPreview(false)}
                className="text-xs h-9"
              >
                Ẩn dữ liệu minh họa
              </Button>
            )}
          </div>
        )}
      </div>

      {!hasRealData && !usingDemoPreview ? (
        <div className="flex flex-col items-center justify-center py-8 sm:py-10 px-4 text-center bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
            <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-white mb-1">
            Chưa ghi nhận mục kiến thức "Tử thần" nào trong Firestore
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
            Dữ liệu học tập SRS thực tế hiện chưa có bản ghi làm sai từ học viên. Khi học viên làm bài tập và gặp khó khăn, các từ vựng hoặc chữ Hán có tỷ lệ sai cao sẽ tự động hiển thị tại đây.
          </p>
          {ALLOW_DEMO_PREVIEW && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowDemoPreview(true)}
              className="mt-4 text-xs"
            >
              Xem dữ liệu minh họa (chỉ chế độ Demo)
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full min-w-0">
          {/* BẢNG / DANH SÁCH TOP TỪ VỰNG TỬ THẦN */}
          {(killerTab === 'ALL' || killerTab === 'VOCABULARY') && (
            <div className={`${killerTab === 'ALL' ? 'lg:col-span-6' : 'lg:col-span-12'} w-full min-w-0`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-red-500 shrink-0" />
                  Top Từ vựng hay nhầm lẫn nhất
                </h3>
                <Badge variant="outline" className="border-red-200 text-red-600 bg-red-50 dark:bg-red-900/20 text-[10px] sm:text-xs">
                  Top {filteredKillerVocab.length}
                </Badge>
              </div>

              {/* Dạng Mobile App Card List */}
              <div className="block sm:hidden divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-900/50 rounded-2xl p-3 border border-slate-100 dark:border-slate-800">
                {filteredKillerVocab.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => item.rawItem && onOpenContentModal('vocabulary', item.rawItem)}
                    className="py-2.5 first:pt-1 last:pb-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                          idx < 3 ? 'bg-red-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}>
                          {idx + 1}
                        </span>
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{item.term}</span>
                        <span className="text-xs text-slate-400 truncate">({item.reading})</span>
                      </div>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-red-200 text-red-600 shrink-0">
                        {item.level}
                      </Badge>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mb-1.5">
                      {item.meaning}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 gap-2 mb-1">
                      <span className="font-extrabold text-red-600">{item.errorRate}% sai ({item.wrongCount}/{item.totalAttempts})</span>
                      <span>Ease: {item.avgEaseFactor} • {item.affectedLearners} HV</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div style={{ width: `${item.errorRate}%` }} className="h-full bg-gradient-to-r from-orange-500 to-red-600 rounded-full" />
                    </div>
                  </div>
                ))}
                {filteredKillerVocab.length === 0 && (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Không có dữ liệu từ vựng ở cấp độ này.
                  </div>
                )}
              </div>

              {/* Dạng Desktop Table */}
              <div className="hidden sm:block w-full max-w-full overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800">
                <Table className="w-full min-w-[500px]">
                  <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                    <TableRow>
                      <TableHead className="pl-4">Hạng & Từ vựng</TableHead>
                      <TableHead>Nghĩa & Cấp độ</TableHead>
                      <TableHead>Tỷ lệ sai / SRS</TableHead>
                      <TableHead className="text-right pr-4">Tối ưu</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredKillerVocab.map((item, idx) => (
                      <TableRow
                        key={item.id}
                        onClick={() => item.rawItem && onOpenContentModal('vocabulary', item.rawItem)}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <TableCell className="pl-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                                idx < 3
                                  ? 'bg-red-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-base text-slate-800 dark:text-white truncate">{item.term}</div>
                              <div className="text-xs text-slate-500 truncate">{item.reading}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[160px] truncate">
                            {item.meaning}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-red-200 text-red-600">
                              {item.level}
                            </Badge>
                            <span className="text-[11px] text-slate-400">{item.affectedLearners} HV gặp khó</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-red-600 dark:text-red-400">{item.errorRate}% sai</span>
                            <span className="text-[11px] text-slate-400">({item.wrongCount}/{item.totalAttempts})</span>
                          </div>
                          <div className="w-28 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-1">
                            <div
                              style={{ width: `${item.errorRate}%` }}
                              className="h-full bg-gradient-to-r from-orange-500 to-red-600 rounded-full"
                            />
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Ease Factor: {item.avgEaseFactor}</div>
                        </TableCell>
                        <TableCell className="text-right pr-4" onClick={e => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => item.rawItem && onOpenContentModal('vocabulary', item.rawItem)}
                            className="h-8 px-2.5 text-xs text-slate-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                            title="Chỉnh sửa ví dụ / giải thích cho từ vựng này"
                          >
                            <Settings className="w-3.5 h-3.5 mr-1" /> Sửa
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredKillerVocab.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-slate-500 text-xs">
                          Không có dữ liệu từ vựng ở cấp độ này.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* BẢNG / DANH SÁCH TOP KANJI TỬ THẦN */}
          {(killerTab === 'ALL' || killerTab === 'KANJI') && (
            <div className={`${killerTab === 'ALL' ? 'lg:col-span-6' : 'lg:col-span-12'} w-full min-w-0`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-600 shrink-0" />
                  Top Kanji khó nhớ nhất
                </h3>
                <Badge variant="outline" className="border-purple-200 text-purple-600 bg-purple-50 dark:bg-purple-900/20 text-[10px] sm:text-xs">
                  Top {filteredKillerKanji.length}
                </Badge>
              </div>

              {/* Dạng Mobile App Card List */}
              <div className="block sm:hidden divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-900/50 rounded-2xl p-3 border border-slate-100 dark:border-slate-800">
                {filteredKillerKanji.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => item.rawItem && onOpenContentModal('kanji', item.rawItem)}
                    className="py-2.5 first:pt-1 last:pb-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                          idx < 3 ? 'bg-purple-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}>
                          {idx + 1}
                        </span>
                        <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg font-serif font-bold text-slate-800 dark:text-white shrink-0">
                          {item.term}
                        </div>
                        <div className="min-w-0">
                          <span className="font-extrabold text-xs text-red-600 uppercase truncate">{item.reading}</span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-200 text-purple-600 shrink-0">
                        {item.level}
                      </Badge>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mb-1.5 pl-7">
                      {item.meaning}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 gap-2 mb-1 pl-7">
                      <span className="font-extrabold text-red-600">{item.errorRate}% sai ({item.wrongCount}/{item.totalAttempts})</span>
                      <span>Ease: {item.avgEaseFactor} • {item.affectedLearners} HV</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div style={{ width: `${item.errorRate}%` }} className="h-full bg-gradient-to-r from-purple-500 to-red-600 rounded-full" />
                    </div>
                  </div>
                ))}
                {filteredKillerKanji.length === 0 && (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Không có dữ liệu Kanji ở cấp độ này.
                  </div>
                )}
              </div>

              {/* Dạng Desktop Table */}
              <div className="hidden sm:block w-full max-w-full overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800">
                <Table className="w-full min-w-[500px]">
                  <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                    <TableRow>
                      <TableHead className="pl-4">Hạng & Hán tự</TableHead>
                      <TableHead>Âm Hán Việt & Nghĩa</TableHead>
                      <TableHead>Tỷ lệ sai / SRS</TableHead>
                      <TableHead className="text-right pr-4">Tối ưu</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredKillerKanji.map((item, idx) => (
                      <TableRow
                        key={item.id}
                        onClick={() => item.rawItem && onOpenContentModal('kanji', item.rawItem)}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <TableCell className="pl-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                                idx < 3
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xl font-serif font-bold text-slate-800 dark:text-white shrink-0">
                              {item.term}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-extrabold text-red-600 dark:text-red-400 uppercase">
                            {item.reading}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 max-w-[150px] truncate">
                            {item.meaning}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-200 text-purple-600">
                              {item.level}
                            </Badge>
                            <span className="text-[11px] text-slate-400">{item.affectedLearners} HV sai</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-red-600 dark:text-red-400">{item.errorRate}% sai</span>
                            <span className="text-[11px] text-slate-400">({item.wrongCount}/{item.totalAttempts})</span>
                          </div>
                          <div className="w-28 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-1">
                            <div
                              style={{ width: `${item.errorRate}%` }}
                              className="h-full bg-gradient-to-r from-purple-500 to-red-600 rounded-full"
                            />
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Ease Factor: {item.avgEaseFactor}</div>
                        </TableCell>
                        <TableCell className="text-right pr-4" onClick={e => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => item.rawItem && onOpenContentModal('kanji', item.rawItem)}
                            className="h-8 px-2.5 text-xs text-slate-600 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 cursor-pointer"
                            title="Bổ sung câu chuyện mẹo nhớ (Mnemonic) cho chữ Kanji này"
                          >
                            <Settings className="w-3.5 h-3.5 mr-1" /> Mẹo nhớ
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredKillerKanji.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-slate-500 text-xs">
                          Không có dữ liệu Kanji ở cấp độ này.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>
      )}
    </BentoBox>
  );
};

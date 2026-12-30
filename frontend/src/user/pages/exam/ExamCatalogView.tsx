import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  FileCheck,
  FileText,
  Headphones,
  Lightbulb,
  Search,
  Target,
  X
} from 'lucide-react';
import type { Exam } from '../../types/kizuna';
import type { UserExamResult } from '../../services/progressService';
import { JLPT_STANDARD_DURATIONS, LEVEL_FILTERS, type ExamMode } from './examConstants';

interface ExamCatalogViewProps {
  catalogTotalExams: number;
  levelFilter: string;
  searchQuery: string;
  filteredExams: Exam[];
  examResults: Record<string, UserExamResult>;
  loading: boolean;
  loadingExamDetail: boolean;
  loadErrorMsg: string | null;
  onChangeLevelFilter: (level: string) => void;
  onChangeSearchQuery: (q: string) => void;
  onStartExam: (examId: string, mode: ExamMode) => void;
  onClearError: () => void;
}

export const ExamCatalogView: React.FC<ExamCatalogViewProps> = ({
  catalogTotalExams,
  levelFilter,
  searchQuery,
  filteredExams,
  examResults,
  loading,
  loadingExamDetail,
  loadErrorMsg,
  onChangeLevelFilter,
  onChangeSearchQuery,
  onStartExam,
  onClearError
}) => (
  <div className="max-w-6xl mx-auto pb-16 space-y-5">
    <style>{`
      @keyframes kanjiSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes kizunaModalIn {
        from { opacity: 0; transform: scale(0.96) translateY(6px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
    `}</style>

    <div className="bg-gradient-to-br from-white to-stone-50 dark:from-slate-900 dark:to-slate-900/95 border border-slate-200 dark:border-slate-800 border-l-4 border-l-rose-600 rounded-2xl p-5 sm:p-7 shadow-xs transition-colors">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white m-0 font-jp-serif">
          Kho Đề Thi JLPT (N5 – N1)
        </h1>
        <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
          {catalogTotalExams} bộ đề chính thức
        </span>
      </div>

      <div className="flex gap-2.5 flex-wrap">
        <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
          <Target size={14} className="text-rose-600 dark:text-rose-400" />
          <span>{catalogTotalExams} bộ đề JLPT chuẩn hóa N5 – N1</span>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
          <Clock size={14} className="text-teal-600 dark:text-teal-400" />
          <span>Thi thật (ẩn Furigana, tính giờ) & Luyện tập (xem đáp án, từ vựng & giải thích ngay)</span>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
          <FileCheck size={14} className="text-blue-600 dark:text-blue-400" />
          <span>Tự động chấm & lưu tiến trình</span>
        </div>
      </div>
    </div>

    <div className="flex gap-2 flex-wrap">
      {LEVEL_FILTERS.map(lvl => {
        const isSelected = levelFilter === lvl.id;
        return (
          <button
            key={lvl.id}
            type="button"
            onClick={() => onChangeLevelFilter(lvl.id)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all flex items-center gap-1.5 border ${
              isSelected
                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600'
            }`}
          >
            <span className={`text-[11px] font-black font-jp-serif ${isSelected ? 'opacity-95' : 'opacity-70'}`}>
              {lvl.kanji}
            </span>
            <span>{lvl.label}</span>
          </button>
        );
      })}
    </div>

    <div className="flex justify-between items-center flex-wrap gap-3">
      <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
        Tìm thấy <span className="text-rose-600 dark:text-rose-400 font-black">{filteredExams.length}</span> bộ đề thi:
      </div>

      <div className="relative min-w-[260px] w-full sm:w-72">
        <Search size={15} className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          placeholder="Tìm theo năm, tên đề (vd: 2024, 07)..."
          value={searchQuery}
          onChange={e => onChangeSearchQuery(e.target.value)}
          className="w-full py-2 pl-9 pr-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 text-xs sm:text-sm outline-none focus:border-rose-500 dark:focus:border-rose-500 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onChangeSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>

    {loading || loadingExamDetail ? (
      <div className="p-14 text-center text-slate-500 dark:text-slate-400 text-sm flex flex-col items-center gap-3">
        <div className="w-7 h-7 border-[3px] border-slate-200 dark:border-slate-700 border-t-rose-600 rounded-full animate-[kanjiSpin_0.8s_linear_infinite]" />
        <span>{loadingExamDetail ? 'Đang mở phòng thi và thiết lập đề...' : 'Đang nạp danh mục đề thi...'}</span>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredExams.map(exam => {
          const pastResult = examResults[exam.id];
          const standardDuration = JLPT_STANDARD_DURATIONS[exam.level?.toUpperCase()] || 120;
          const durationMin = (exam.durationMinutes && exam.durationMinutes > 0)
            ? exam.durationMinutes
            : standardDuration;

          return (
            <div
              key={exam.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border p-5 flex flex-col transition-all duration-150 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-rose-400 dark:hover:border-rose-500 ${
                pastResult
                  ? pastResult.isPassed
                    ? 'border-emerald-200 dark:border-emerald-800/80 border-l-4 border-l-emerald-600'
                    : 'border-rose-200 dark:border-rose-800/80 border-l-4 border-l-rose-600'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex justify-between items-center mb-2.5">
                <span className="bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-md px-2 py-0.5 text-[11px] font-black">
                  {exam.level}
                </span>
                <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-semibold">
                  <Clock size={13} /> {durationMin} phút
                </span>
              </div>

              <h3 className="text-base sm:text-[17px] font-extrabold text-slate-900 dark:text-white m-0 mb-2 font-jp-serif">
                {exam.label}
              </h3>

              {pastResult && (
                <div className={`rounded-lg px-2.5 py-1.5 mb-3 flex items-center justify-between text-[11px] border ${
                  pastResult.isPassed
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                }`}>
                  <span className="font-extrabold flex items-center gap-1">
                    {pastResult.isPassed ? <Check size={13} strokeWidth={3} /> : <AlertCircle size={13} />}
                    {pastResult.score}/{pastResult.total} câu ({pastResult.percentage}%) · {pastResult.isPassed ? 'Đạt' : 'Chưa đạt'}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 text-[10px] flex items-center gap-1">
                    <Calendar size={10} />
                    {new Date(pastResult.completedAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
              )}

              <div className="flex gap-1.5 flex-wrap mb-4">
                <span className="inline-flex items-center gap-1 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                  <FileText size={12} /> {exam.actualQuestionCount || exam.totalQuestions} câu hỏi
                </span>
                {exam.audioUrl && (
                  <span className="inline-flex items-center gap-1 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                    <Headphones size={12} /> Choukai
                  </span>
                )}
                {exam.explanationCount && exam.explanationCount > 0 ? (
                  <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                    <Lightbulb size={12} /> {exam.explanationCount} giải thích
                  </span>
                ) : null}
              </div>

              <div className="mt-auto grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onStartExam(exam.id, 'exam')}
                  className={`w-full py-2.5 px-2 rounded-xl font-bold text-xs sm:text-[13px] text-white cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                    pastResult
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-slate-800 dark:bg-slate-700 hover:bg-rose-600 dark:hover:bg-rose-600'
                  }`}
                >
                  <span>{pastResult ? 'Thi lại' : 'Thi thật'}</span>
                  <ArrowRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => onStartExam(exam.id, 'practice')}
                  className="w-full py-2.5 px-2 rounded-xl font-bold text-xs sm:text-[13px] bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-600 hover:text-white hover:border-teal-600 dark:hover:bg-teal-600 dark:hover:text-white cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                >
                  <Lightbulb size={13} />
                  <span>Luyện tập</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    )}

    {loadErrorMsg && (
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col gap-4 animate-[kizunaModalIn_0.2s_cubic-bezier(0.16,1,0.3,1)]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertCircle size={24} />
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white m-0">
              Thông báo
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed m-0">
            {loadErrorMsg}
          </p>
          <div className="flex justify-end mt-1">
            <button
              type="button"
              onClick={onClearError}
              className="px-5 py-2 bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-colors"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      </div>
    )}
  </div>
);

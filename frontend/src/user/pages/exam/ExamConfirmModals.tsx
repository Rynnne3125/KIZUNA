import React from 'react';
import { AlertCircle, CheckCircle2, FileCheck } from 'lucide-react';
import { formatExamTime } from './examConstants';

interface ExamConfirmModalsProps {
  examLabel: string;
  examLevel: string;
  showSubmitModal: boolean;
  showExitModal: boolean;
  answeredCount: number;
  unansweredCount: number;
  totalQuestionsCount: number;
  secondsRemaining: number;
  onCancelSubmit: () => void;
  onConfirmSubmit: () => void;
  onCancelExit: () => void;
  onConfirmExit: () => void;
}

export const ExamConfirmModals: React.FC<ExamConfirmModalsProps> = ({
  examLabel,
  examLevel,
  showSubmitModal,
  showExitModal,
  answeredCount,
  unansweredCount,
  totalQuestionsCount,
  secondsRemaining,
  onCancelSubmit,
  onConfirmSubmit,
  onCancelExit,
  onConfirmExit
}) => (
  <>
    {showSubmitModal && (
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col gap-5 animate-[kizunaModalIn_0.2s_cubic-bezier(0.16,1,0.3,1)]">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${
              unansweredCount > 0
                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
            }`}>
              {unansweredCount > 0 ? <AlertCircle size={25} /> : <FileCheck size={25} />}
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white m-0 font-jp-serif">
                Xác nhận nộp bài thi
              </h3>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {examLabel} ({examLevel})
              </div>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">TIẾN ĐỘ TRẢ LỜI</div>
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {answeredCount} <span className="text-xs text-slate-500 dark:text-slate-400">/ {totalQuestionsCount} câu</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">THỜI GIAN CÒN LẠI</div>
              <div className={`text-lg font-black mt-0.5 ${
                secondsRemaining < 300 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
              }`}>
                {formatExamTime(secondsRemaining)}
              </div>
            </div>
          </div>

          {unansweredCount > 0 ? (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3 text-xs sm:text-sm text-rose-800 dark:text-rose-200 leading-relaxed flex gap-2.5">
              <AlertCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                Bạn còn <strong className="text-rose-700 dark:text-rose-300">{unansweredCount} câu hỏi chưa trả lời</strong>!
                Các câu chưa làm sẽ được tính là 0 điểm. Bạn có chắc chắn muốn nộp bài ngay không?
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 leading-relaxed flex gap-2.5">
              <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                Bạn đã hoàn thành đủ <strong>{totalQuestionsCount}</strong> câu hỏi. Hãy xác nhận để chấm điểm và lưu tiến trình!
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 mt-1">
            <button
              type="button"
              onClick={onCancelSubmit}
              className="px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-colors"
            >
              Kiểm tra lại bài
            </button>
            <button
              type="button"
              onClick={onConfirmSubmit}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              <CheckCircle2 size={16} /> Xác nhận nộp bài
            </button>
          </div>
        </div>
      </div>
    )}

    {showExitModal && (
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col gap-4 animate-[kizunaModalIn_0.2s_cubic-bezier(0.16,1,0.3,1)]">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertCircle size={25} />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white m-0 font-jp-serif">
                Rời khỏi phòng thi?
              </h3>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Bài làm hiện tại chưa được nộp
              </div>
            </div>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
            Bạn đã trả lời được <strong>{answeredCount}</strong> câu hỏi. Nếu rời phòng thi bây giờ, kết quả lần thi này sẽ không được lưu vào hệ thống.
          </div>

          <div className="flex justify-end gap-2.5 mt-1">
            <button
              type="button"
              onClick={onCancelExit}
              className="px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-colors"
            >
              Ở lại làm tiếp
            </button>
            <button
              type="button"
              onClick={onConfirmExit}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-extrabold text-xs sm:text-sm cursor-pointer transition-colors"
            >
              Xác nhận rời đi
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);

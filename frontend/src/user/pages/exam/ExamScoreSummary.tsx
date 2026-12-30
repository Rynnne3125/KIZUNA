import React from 'react';
import { AlertCircle, Award, CheckCircle2, Clock, FileText, Sparkles } from 'lucide-react';
import { formatExamDurationSpent, type ScoreDetail } from './examConstants';
import type { ExamBehaviorSummary } from './useExamBehaviorTracker';

interface ExamScoreSummaryProps {
  scoreResult: ScoreDetail;
  totalDurationSeconds: number;
  behaviorSummary?: ExamBehaviorSummary | null;
}

export const ExamScoreSummary: React.FC<ExamScoreSummaryProps> = ({
  scoreResult,
  totalDurationSeconds,
  behaviorSummary
}) => (
  <div className="bg-gradient-to-br from-white to-stone-50 dark:from-slate-900 dark:to-slate-900/95 border border-slate-200 dark:border-slate-800 border-l-4 border-l-rose-600 rounded-2xl p-5 sm:p-7 shadow-sm">
    {scoreResult.isTimeUp && (
      <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-3 mb-4 text-xs sm:text-sm font-bold text-rose-800 dark:text-rose-300 flex items-center gap-2">
        <AlertCircle size={16} className="text-rose-500 shrink-0" />
        <span>Hết thời gian thi chính thức theo chuẩn JLPT! Hệ thống đã tự động thu bài và chấm điểm của bạn.</span>
      </div>
    )}

    <div className="text-center mb-5">
      <div className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold mb-3 border ${
        scoreResult.percentage >= 80
          ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
          : scoreResult.percentage >= 50
            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
            : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
      }`}>
        {scoreResult.percentage >= 80 ? (
          <>
            <Sparkles size={15} />
            <span>合格見込み · XUẤT SẮC - ĐẠT CHUẨN ĐỖ CAO</span>
          </>
        ) : scoreResult.percentage >= 50 ? (
          <>
            <Award size={15} />
            <span>合格圏内 · ĐẠT CHUẨN ĐỖ CƠ BẢN</span>
          </>
        ) : (
          <>
            <AlertCircle size={15} />
            <span>要復習 · CẦN CỐ GẮNG ÔN TẬP THÊM</span>
          </>
        )}
      </div>

      <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mb-1">
        {scoreResult.correct}{' '}
        <span className="text-xl text-slate-500 dark:text-slate-400">/ {scoreResult.total} câu đúng</span>
        <span className="text-2xl text-rose-600 dark:text-rose-400 ml-2.5">({scoreResult.percentage}%)</span>
      </div>
      <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        Tiến trình đã được tự động lưu vào hồ sơ học tập KIZUNA của bạn
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Clock size={13} /> THỜI GIAN LÀM BÀI
        </div>
        <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
          {formatExamDurationSpent(scoreResult.timeSpentSeconds)}
        </div>
        <div className="text-[11px] text-slate-400 mt-0.5">
          Quy định: {Math.round(totalDurationSeconds / 60)} phút
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
        <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <FileText size={13} /> TIẾN ĐỘ TRẢ LỜI
        </div>
        <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
          {scoreResult.total - scoreResult.unanswered} / {scoreResult.total} câu
        </div>
        <div className="text-[11px] text-slate-400 mt-0.5">
          Hoàn thành {Math.round(((scoreResult.total - scoreResult.unanswered) / (scoreResult.total || 1)) * 100)}% đề thi
        </div>
      </div>

      <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-3">
        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
          <CheckCircle2 size={13} /> SỐ CÂU ĐÚNG
        </div>
        <div className="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-1">
          {scoreResult.correct} câu
        </div>
        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
          Đạt {scoreResult.percentage}% điểm
        </div>
      </div>

      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 rounded-xl p-3">
        <div className="text-[11px] font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
          <AlertCircle size={13} /> CÂU SAI & BỎ QUA
        </div>
        <div className="text-lg font-black text-rose-700 dark:text-rose-300 mt-1">
          {scoreResult.wrong + scoreResult.unanswered} câu
        </div>
        <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
          {scoreResult.wrong} câu sai · {scoreResult.unanswered} chưa chọn
        </div>
      </div>
    </div>

    <div className="mt-4 p-2.5 px-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 text-center">
      Toàn bộ câu hỏi bên dưới đã mở khóa đầy đủ Furigana, giải thích từ vựng/ngữ pháp và kịch bản dịch nghĩa để bạn ôn tập.
    </div>

    {behaviorSummary && (
      <div className="mt-4 p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 space-y-2.5 text-xs">
        <div className="font-extrabold text-amber-900 dark:text-amber-300">
          Chẩn đoán hành vi phòng thi
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-slate-700">
            <div className="font-black text-base text-slate-900 dark:text-white">{behaviorSummary.totalChanges}</div>
            <div className="text-[10px] text-slate-500">Lần đổi đáp án</div>
          </div>
          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900">
            <div className="font-black text-base text-rose-600">{behaviorSummary.rightToWrongChanges}</div>
            <div className="text-[10px] text-slate-500">Đúng → Sai</div>
          </div>
          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900">
            <div className="font-black text-base text-emerald-600">{behaviorSummary.wrongToRightChanges}</div>
            <div className="text-[10px] text-slate-500">Sai → Đúng</div>
          </div>
          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <div className="font-black text-base text-slate-900 dark:text-white">{behaviorSummary.rushedGuessesCount}</div>
            <div className="text-[10px] text-slate-500">Chọn vội (&lt;3s)</div>
          </div>
        </div>
        <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300 list-disc pl-4">
          {behaviorSummary.studyPlan7Days.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>
    )}
  </div>
);

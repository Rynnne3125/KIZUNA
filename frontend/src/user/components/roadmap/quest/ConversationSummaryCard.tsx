import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { RoleplaySessionSummary } from '../../../services/aiSenseiService';

interface ConversationSummaryCardProps {
  summary: RoleplaySessionSummary;
  onChangeRoleRetry: () => void;
  hasNextScenario: boolean;
  onNextScenario: () => void;
  onSubmitFeedback: (reason: string) => Promise<void>;
}

export const ConversationSummaryCard: React.FC<ConversationSummaryCardProps> = ({
  summary,
  onChangeRoleRetry,
  hasNextScenario,
  onNextScenario,
  onSubmitFeedback
}) => {
  const [showFeedback, setShowFeedback] = useState(false);
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSend = async () => {
    if (!reason.trim()) return;
    await onSubmitFeedback(reason.trim());
    setSubmitted(true);
    setShowFeedback(false);
    setReason('');
  };

  return (
    <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h4 className="text-sm sm:text-base font-extrabold text-emerald-700 dark:text-emerald-400">
          Tổng kết buổi luyện nói ({summary.totalTurns} lượt)
        </h4>
        <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-black">
          Trung bình: {summary.averageScore}/10
        </span>
      </div>
      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{summary.naturalnessComment}</p>
      {summary.repeatedErrors.length > 0 && (
        <div className="text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl p-2.5">
          <b>Điểm cần lưu ý:</b> {summary.repeatedErrors.join(' • ')}
        </div>
      )}
      {summary.recommendedSrsTerms.length > 0 && (
        <div className="text-slate-600 dark:text-slate-400">
          <b>Từ vựng nên ôn lại:</b> {summary.recommendedSrsTerms.join(', ')}
        </div>
      )}
      <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={onChangeRoleRetry}
          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Đổi vai luyện lại
        </button>
        <div className="flex items-center gap-2">
          {submitted ? (
            <span className="text-emerald-700 dark:text-emerald-400 font-bold">Đã gửi góp ý!</span>
          ) : (
            <button
              type="button"
              onClick={() => setShowFeedback(v => !v)}
              className="text-slate-500 underline cursor-pointer"
            >
              Góp ý cách chấm
            </button>
          )}
          {hasNextScenario && (
            <button
              type="button"
              onClick={onNextScenario}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs cursor-pointer"
            >
              Sang tình huống tiếp theo →
            </button>
          )}
        </div>
      </div>
      {showFeedback && !submitted && (
        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Chia sẻ ngắn nếu bạn thấy điểm chưa hợp lý..."
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs outline-none"
          />
          <button
            type="button"
            onClick={() => void handleSend()}
            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white font-bold text-xs cursor-pointer"
          >
            Gửi
          </button>
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { AlertCircle, Award, CheckCircle2, Gift, X, Zap } from 'lucide-react';
import {
  DAILY_BONUS_POINTS,
  DAILY_BONUS_XP,
  type DailyQuestItem
} from '../../services/dailyQuestService';

export interface QuestResultModalData {
  quest: DailyQuestItem;
  isCorrect: boolean;
  selectedIndex: number;
  pointsAwarded: number;
  xpAwarded: number;
  bonusJustAwarded: boolean;
  remainingCount: number;
}

interface HomeDailyQuestModalsProps {
  activeDailyQuest: DailyQuestItem | null;
  selectedOptionIdx: number | null;
  questSubmitting: boolean;
  questResultModal: QuestResultModalData | null;
  onCloseQuest: () => void;
  onSelectOption: (idx: number) => void;
  onSubmitAnswer: () => void;
  onCloseResult: () => void;
}

export const HomeDailyQuestModals: React.FC<HomeDailyQuestModalsProps> = ({
  activeDailyQuest,
  selectedOptionIdx,
  questSubmitting,
  questResultModal,
  onCloseQuest,
  onSelectOption,
  onSubmitAnswer,
  onCloseResult
}) => (
  <>
    {activeDailyQuest && (
      <div className="fixed inset-0 z-[110] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
        <div className="bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-5 my-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {activeDailyQuest.categoryLabel}
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  +{activeDailyQuest.pointsReward} pts • +{activeDailyQuest.xpReward} XP
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {activeDailyQuest.title}
              </h3>
            </div>

            <button
              type="button"
              onClick={onCloseQuest}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {activeDailyQuest.passage && (
            <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-slate-800/80 border border-amber-200/70 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap font-jp-serif">
              {activeDailyQuest.passage}
            </div>
          )}

          <div
            className="text-base font-bold text-slate-900 dark:text-white leading-relaxed whitespace-pre-wrap"
            dangerouslySetInnerHTML={{ __html: activeDailyQuest.question }}
          />

          <div className="space-y-2.5">
            {activeDailyQuest.options.map((opt, idx) => {
              const isSelected = selectedOptionIdx === idx;
              const btnClass = isSelected
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-600 text-emerald-900 dark:text-emerald-200 font-bold'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-400';

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={questSubmitting}
                  onClick={() => onSelectOption(idx)}
                  className={`w-full text-left px-4 py-3 rounded-2xl border-2 text-sm flex items-center gap-3 transition-all cursor-pointer disabled:opacity-70 ${btnClass}`}
                >
                  <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-extrabold flex items-center justify-center shrink-0">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="flex-1">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onCloseQuest}
              disabled={questSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={selectedOptionIdx === null || questSubmitting}
              onClick={onSubmitAnswer}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              {questSubmitting ? 'Đang chấm...' : 'Hoàn thành & Xem kết quả'}
            </button>
          </div>
        </div>
      </div>
    )}

    {questResultModal && (
      <div className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
        <div className="animate-daily-quest-in bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 my-auto">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                questResultModal.isCorrect
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
              }`}>
                {questResultModal.isCorrect ? (
                  <CheckCircle2 className="w-7 h-7" />
                ) : (
                  <AlertCircle className="w-7 h-7" />
                )}
              </div>
              <div>
                <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  questResultModal.isCorrect
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                }`}>
                  {questResultModal.quest.categoryLabel}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                  {questResultModal.isCorrect ? 'Chính xác! Đã cộng điểm thưởng' : 'Chưa chính xác'}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseResult}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {questResultModal.isCorrect ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-xl font-black text-emerald-700 dark:text-emerald-300">
                    <Zap className="w-5 h-5 fill-emerald-500 text-emerald-500" />
                    <span>+{questResultModal.pointsAwarded}</span>
                  </div>
                  <div className="text-[11px] font-bold text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                    Điểm Năng Động
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-xl font-black text-indigo-700 dark:text-indigo-300">
                    <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    <span>+{questResultModal.xpAwarded}</span>
                  </div>
                  <div className="text-[11px] font-bold text-indigo-800/80 dark:text-indigo-300/80 mt-0.5">
                    Kinh Nghiệm XP
                  </div>
                </div>
              </div>

              {questResultModal.bonusJustAwarded && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-extrabold flex items-center gap-2">
                  <Gift className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Hoàn thành 3/3 thử thách hôm nay! Đã cộng luôn Rương thưởng (+{DAILY_BONUS_POINTS} pts & +{DAILY_BONUS_XP} XP).</span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 space-y-1">
              <div className="font-extrabold">
                Bạn chọn: {String.fromCharCode(65 + questResultModal.selectedIndex)}. {questResultModal.quest.options[questResultModal.selectedIndex]}
              </div>
              <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                Đáp án đúng: {String.fromCharCode(65 + questResultModal.quest.correctIndex)}. {questResultModal.quest.options[questResultModal.quest.correctIndex]}
              </div>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1">
            <div className="font-extrabold text-slate-900 dark:text-white">Giải thích:</div>
            <p>{questResultModal.quest.explanation}</p>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {questResultModal.remainingCount > 0
                ? `Còn ${questResultModal.remainingCount}/3 thử thách hôm nay`
                : 'Bạn đã hoàn tất toàn bộ thử thách hôm nay!'}
            </span>
            <button
              type="button"
              onClick={onCloseResult}
              className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              Hoàn tất
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);

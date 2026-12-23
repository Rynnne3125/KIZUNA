import type { ScreeningAnswer } from '../../data/placementQuestionBank';

interface Props {
  weeklyHours: ScreeningAnswer['weeklyHours'] | '';
  studyRecency?: ScreeningAnswer['studyRecency'];
  onHoursChange: (value: ScreeningAnswer['weeklyHours']) => void;
  onRecencyChange: (value: NonNullable<ScreeningAnswer['studyRecency']>) => void;
  onBack: () => void;
  onNext: () => void;
  beginner: boolean;
}

export function PlacementStudySurvey({ weeklyHours, studyRecency, onHoursChange, onRecencyChange, onBack, onNext, beginner }: Props) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">Thói quen học tập của bạn</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Giúp KIZUNA đề xuất nhịp độ học phù hợp nhất.</p>
      </div>
      {!beginner && (
        <label className="block space-y-2 text-sm font-bold text-slate-800 dark:text-slate-200">
          <span>Lần gần nhất bạn học tiếng Nhật là khi nào?</span>
          <select
            className="block w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            value={studyRecency ?? ''}
            onChange={event => onRecencyChange(event.target.value as NonNullable<ScreeningAnswer['studyRecency']>)}
          >
            <option value="" disabled>Chọn một câu trả lời</option>
            <option value="currently">Mình vẫn đang học</option>
            <option value="recently">Trong 6 tháng gần đây</option>
            <option value="long_ago">Hơn 6 tháng trước</option>
          </select>
        </label>
      )}
      <label className="block space-y-2 text-sm font-bold text-slate-800 dark:text-slate-200">
        <span>Bạn có thể học tiếng Nhật bao nhiêu giờ mỗi tuần?</span>
        <select
          className="block w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900 outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          value={weeklyHours}
          onChange={event => onHoursChange(event.target.value as ScreeningAnswer['weeklyHours'])}
        >
          <option value="" disabled>Chọn một câu trả lời</option>
          <option value="less_3h">Dưới 3 giờ</option>
          <option value="3_to_7h">Từ 3 đến 7 giờ</option>
          <option value="more_7h">Trên 7 giờ</option>
        </select>
      </label>
      <div className="flex items-center justify-between gap-4 pt-2">
        <button type="button" onClick={onBack} className="px-4 py-2.5 text-sm font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer">Quay lại</button>
        <button type="button" onClick={onNext} disabled={!weeklyHours || (!beginner && !studyRecency)}
          className="rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">Tiếp tục</button>
      </div>
    </div>
  );
}

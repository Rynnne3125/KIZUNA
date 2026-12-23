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
      <h2 className="text-xl font-extrabold text-slate-900">Thói quen học tập của bạn</h2>
      {!beginner && (
        <label className="block space-y-2 font-bold text-slate-800">
          <span>Lần gần nhất bạn học tiếng Nhật là khi nào?</span>
          <select className="block w-full rounded-xl border border-slate-200 bg-white p-3" value={studyRecency ?? ''}
            onChange={event => onRecencyChange(event.target.value as NonNullable<ScreeningAnswer['studyRecency']>)}>
            <option value="" disabled>Chọn một câu trả lời</option>
            <option value="currently">Mình vẫn đang học</option>
            <option value="recently">Trong 6 tháng gần đây</option>
            <option value="long_ago">Hơn 6 tháng trước</option>
          </select>
        </label>
      )}
      <label className="block space-y-2 font-bold text-slate-800">
        <span>Bạn có thể học tiếng Nhật bao nhiêu giờ mỗi tuần?</span>
        <select className="block w-full rounded-xl border border-slate-200 bg-white p-3" value={weeklyHours}
          onChange={event => onHoursChange(event.target.value as ScreeningAnswer['weeklyHours'])}>
          <option value="" disabled>Chọn một câu trả lời</option>
          <option value="less_3h">Dưới 3 giờ</option>
          <option value="3_to_7h">Từ 3 đến 7 giờ</option>
          <option value="more_7h">Trên 7 giờ</option>
        </select>
      </label>
      <div className="flex items-center justify-between gap-4">
        <button type="button" onClick={onBack} className="px-4 py-2 font-bold text-slate-600">Quay lại</button>
        <button type="button" onClick={onNext} disabled={!weeklyHours || (!beginner && !studyRecency)}
          className="rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">Tiếp tục</button>
      </div>
    </div>
  );
}

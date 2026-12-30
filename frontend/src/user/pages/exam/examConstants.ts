export type ExamMode = 'exam' | 'practice';

export interface ScoreDetail {
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  percentage: number;
  isPassed: boolean;
  timeSpentSeconds: number;
  isTimeUp: boolean;
}

// Thời lượng thi chuẩn chính thức theo quy định JLPT (tính bằng phút)
export const JLPT_STANDARD_DURATIONS: Record<string, number> = {
  N5: 105,
  N4: 125,
  N3: 140,
  N2: 155,
  N1: 170
};

export const LEVEL_FILTERS = [
  { id: 'ALL', label: 'Tất cả cấp độ', kanji: '全' },
  { id: 'N5', label: 'N5 Nhập môn (105p)', kanji: '入門' },
  { id: 'N4', label: 'N4 Sơ cấp (125p)', kanji: '初級' },
  { id: 'N3', label: 'N3 Trung cấp (140p)', kanji: '中級' },
  { id: 'N2', label: 'N2 Trung thượng (155p)', kanji: '中上' },
  { id: 'N1', label: 'N1 Thượng cấp (170p)', kanji: '上級' }
];

export function formatExamTime(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatExamDurationSpent(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h} giờ ${m} phút ${s} giây`;
  if (m > 0) return `${m} phút ${s} giây`;
  return `${s} giây`;
}

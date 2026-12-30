import { useRef } from 'react';

export interface ExamBehaviorSummary {
  totalChanges: number;
  rightToWrongChanges: number;
  wrongToRightChanges: number;
  rushedGuessesCount: number;
  avgSecondsPerQuestion: number;
  studyPlan7Days: string[];
}

/**
 * Tracks real client-side JLPT exam-taking behavior (#25b):
 * - Answer changes (specifically right -> wrong self-doubt flips)
 * - Rushed guesses (< 3s)
 * - Per-question timing
 */
export function useExamBehaviorTracker() {
  const startTimeRef = useRef<number>(Date.now());
  const lastActionRef = useRef<number>(Date.now());
  const changeLogRef = useRef<Array<{ questionId: string; prev: string; next: string; elapsedSec: number }>>([]);
  const rushedSetRef = useRef<Set<string>>(new Set());

  const reset = () => {
    const now = Date.now();
    startTimeRef.current = now;
    lastActionRef.current = now;
    changeLogRef.current = [];
    rushedSetRef.current = new Set();
  };

  const recordAnswer = (questionId: string, prevChoice: string | undefined, nextChoice: string) => {
    const now = Date.now();
    const elapsedSec = (now - lastActionRef.current) / 1000;
    lastActionRef.current = now;

    if (!prevChoice && elapsedSec > 0 && elapsedSec < 3) {
      rushedSetRef.current.add(questionId);
    }
    if (prevChoice && prevChoice !== nextChoice) {
      changeLogRef.current.push({ questionId, prev: prevChoice, next: nextChoice, elapsedSec });
    }
  };

  const buildSummary = (
    questionSets: Array<{ questions?: Array<{ id: string; correctAnswer: string }> }>,
    timeSpentSeconds: number
  ): ExamBehaviorSummary => {
    const correctMap = new Map<string, string>();
    for (const qs of questionSets) {
      for (const q of qs.questions || []) {
        correctMap.set(q.id, q.correctAnswer);
      }
    }

    let rightToWrong = 0;
    let wrongToRight = 0;
    for (const ch of changeLogRef.current) {
      const truth = correctMap.get(ch.questionId);
      if (!truth) continue;
      if (ch.prev === truth && ch.next !== truth) rightToWrong++;
      else if (ch.prev !== truth && ch.next === truth) wrongToRight++;
    }

    const totalQ = Math.max(1, correctMap.size);
    const avgSec = Number((Math.max(1, timeSpentSeconds) / totalQ).toFixed(1));
    const plan: string[] = [];
    if (rightToWrong > 0) {
      plan.push(`Ngày 1–2: Luyện đọc kỹ câu phủ định và tin vào trực giác đầu (bạn đổi ${rightToWrong} câu từ đúng → sai).`);
    }
    if (rushedSetRef.current.size > 0) {
      plan.push(`Ngày 3–4: Dành tối thiểu 5–10s mỗi câu để giảm ${rushedSetRef.current.size} câu chọn vội.`);
    }
    plan.push('Ngày 5: Ôn lại các từ bẫy Hán–Việt trong Phòng Lab AI → Bẫy Hán–Việt.');
    plan.push('Ngày 6–7: Ôn lại câu sai qua FSRS-5 và thi thử lại chế độ Thi thật có bấm giờ.');

    return {
      totalChanges: changeLogRef.current.length,
      rightToWrongChanges: rightToWrong,
      wrongToRightChanges: wrongToRight,
      rushedGuessesCount: rushedSetRef.current.size,
      avgSecondsPerQuestion: avgSec,
      studyPlan7Days: plan
    };
  };

  return { reset, recordAnswer, buildSummary };
}

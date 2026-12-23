import type { DiagnosticQuestion } from '../data/placementQuestionBank';

export interface ReviewMistake {
  id: string;
  level: DiagnosticQuestion['level'];
  text: string;
}

const historyKey = (userId: string) => `kizuna_offline_review_${userId}`;

export function saveReviewMistakes(
  userId: string,
  questions: DiagnosticQuestion[],
  answers: Record<string, string>
) {
  if (questions.length === 0) return;
  const mistakes = questions.flatMap(question => {
    const selected = answers[question.id];
    if (!selected || selected === question.correctAnswer) return [];
    const expected = question.options.find(option => option.key === question.correctAnswer)?.text;
    const chosen = question.options.find(option => option.key === selected)?.text;
    return [{
      id: question.id,
      level: question.level,
      text: [question.question, question.contextJp, expected && `Đáp án đúng: ${expected}`,
        chosen && `Đã chọn: ${chosen}`, question.explanationVi].filter(Boolean).join('\n').slice(0, 900)
    }];
  });
  try {
    localStorage.setItem(historyKey(userId), JSON.stringify(mistakes));
  } catch {
    // Review history is optional and must not block placement.
  }
}

export function readReviewMistakes(userId: string): ReviewMistake[] | null {
  try {
    return JSON.parse(localStorage.getItem(historyKey(userId)) ?? 'null');
  } catch {
    return null;
  }
}

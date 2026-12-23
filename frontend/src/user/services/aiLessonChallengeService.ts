import { authService } from './authService';

export type AiChallengeKind = 'VOCAB' | 'GRAMMAR';
export type AiChallengeDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface AiChallengeLessonItem {
  term: string;
  reading?: string;
  meaning?: string;
  exampleJp?: string;
  exampleVi?: string;
  explanation?: string;
}

export interface AiChallengeRequest {
  kind: AiChallengeKind;
  level: string;
  bookName: string;
  unitTitle: string;
  difficulty: AiChallengeDifficulty;
  questionCount: number;
  allowOutOfLevelVocab: boolean;
  items: AiChallengeLessonItem[];
}

export interface AiChallengeQuestion {
  id: string;
  questionType: string;
  questionJp: string;
  contextVi?: string;
  options: string[];
  correctIndex: number;
  targetItem?: string;
  explanationVi: string;
}

export interface AiChallengeBundle {
  challengeTitle: string;
  kind: AiChallengeKind;
  level: string;
  difficulty: AiChallengeDifficulty;
  allowOutOfLevelVocab: boolean;
  readingPassageJp?: string;
  readingPassageVi?: string;
  questions: AiChallengeQuestion[];
  questionCount: number;
  model: string;
  source: string;
  latencyMs?: number;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function buildLocalFallbackChallenge(req: AiChallengeRequest): AiChallengeBundle {
  const cleanItems = req.items.filter(i => i.term && i.term.trim().length > 0);
  const count = Math.max(8, Math.min(20, req.questionCount));
  const meaningPool = cleanItems.map(i => (i.meaning || '').trim()).filter(Boolean);
  const termPool = cleanItems.map(i => i.term.trim()).filter(Boolean);
  const defaultDistractors = ['Công việc', 'Học tập', 'Thời gian', 'Địa điểm', 'Kế hoạch', 'Cảm xúc'];

  const questions: AiChallengeQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const target = cleanItems[i % Math.max(1, cleanItems.length)];
    const term = target?.term?.trim() || '日本語';
    const reading = target?.reading?.trim() || '';
    const meaning = target?.meaning?.trim() || `Nghĩa của ${term}`;
    const exampleJp = target?.exampleJp?.trim() || '';
    const exampleVi = target?.exampleVi?.trim() || '';

    const useCloze = Boolean(exampleJp && exampleJp.includes(term) && (req.difficulty !== 'EASY' || i % 2 === 1));
    let questionJp: string;
    let correctAnswer: string;
    let pool: string[];
    let questionType: string;

    if (useCloze) {
      questionType = 'CLOZE';
      questionJp = exampleJp.replace(term, '（　　　）');
      correctAnswer = term;
      pool = termPool;
    } else if (req.kind === 'GRAMMAR') {
      questionType = 'USAGE';
      questionJp = exampleJp
        ? `Chọn ý nghĩa đúng của mẫu 「${term}」 trong câu: ${exampleJp}`
        : `Mẫu ngữ pháp 「${term}」 mang ý nghĩa nào sau đây?`;
      correctAnswer = meaning;
      pool = meaningPool;
    } else {
      questionType = 'MEANING';
      questionJp =
        reading && reading !== term
          ? `Từ 「${term}（${reading}）」 có nghĩa là gì?`
          : `Từ 「${term}」 có nghĩa là gì?`;
      correctAnswer = meaning;
      pool = meaningPool;
    }

    const optSet = new Set<string>([correctAnswer]);
    for (let k = 0; k < pool.length && optSet.size < 4; k++) {
      const cand = pool[(i + k * 2 + 1) % pool.length];
      if (cand && cand.toLowerCase() !== correctAnswer.toLowerCase()) optSet.add(cand);
    }
    for (const d of defaultDistractors) {
      if (optSet.size >= 4) break;
      if (d.toLowerCase() !== correctAnswer.toLowerCase()) optSet.add(d);
    }

    const options = Array.from(optSet);
    const shift = (i + 1) % options.length;
    const rotated = [...options.slice(shift), ...options.slice(0, shift)];
    const correctIndex = Math.max(0, rotated.indexOf(correctAnswer));

    questions.push({
      id: `local_aiq_${i + 1}`,
      questionType,
      questionJp,
      contextVi: exampleVi,
      options: rotated,
      correctIndex,
      targetItem: term,
      explanationVi: `「${term}」${reading && reading !== term ? ` (${reading})` : ''} mang nghĩa: ${meaning}${exampleVi ? `. Ví dụ: ${exampleVi}` : '.'}`
    });
  }

  return {
    challengeTitle: `A.I. Challenge · ${req.unitTitle}`,
    kind: req.kind,
    level: req.level,
    difficulty: req.difficulty,
    allowOutOfLevelVocab: req.allowOutOfLevelVocab,
    readingPassageJp: '',
    readingPassageVi: '',
    questions,
    questionCount: questions.length,
    model: 'kizuna-local-fallback',
    source: 'LOCAL_FALLBACK'
  };
}

export const aiLessonChallengeService = {
  async generateChallenge(req: AiChallengeRequest): Promise<AiChallengeBundle> {
    const safeCount = Math.max(8, Math.min(20, Math.round(req.questionCount)));
    const payload: AiChallengeRequest = {
      ...req,
      questionCount: safeCount,
      items: req.items.filter(i => i.term && i.term.trim().length > 0).slice(0, 45)
    };

    if (payload.items.length === 0) {
      throw new Error('Bài học hiện chưa có nội dung để tạo A.I. Challenge.');
    }

    const jwt = authService.getBackendJwt();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (jwt) headers.Authorization = `Bearer ${jwt}`;

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/ai/lesson-challenge`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(35_000)
      });

      if (response.ok) {
        const json = await response.json();
        const data = json?.data;
        if (data && Array.isArray(data.questions) && data.questions.length > 0) {
          const normalizedQuestions: AiChallengeQuestion[] = data.questions
            .map((q: any, idx: number) => {
              const opts = Array.isArray(q?.options) ? q.options.map(String).filter(Boolean).slice(0, 4) : [];
              const correctIdx =
                typeof q?.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < opts.length
                  ? q.correctIndex
                  : 0;
              return {
                id: String(q?.id || `aiq_${idx + 1}`),
                questionType: String(q?.questionType || 'CLOZE'),
                questionJp: String(q?.questionJp || ''),
                contextVi: q?.contextVi ? String(q.contextVi) : '',
                options: opts,
                correctIndex: correctIdx,
                targetItem: q?.targetItem ? String(q.targetItem) : '',
                explanationVi: String(q?.explanationVi || '')
              };
            })
            .filter((q: AiChallengeQuestion) => q.questionJp && q.options.length === 4);

          if (normalizedQuestions.length > 0) {
            return {
              challengeTitle: String(data.challengeTitle || `A.I. Challenge · ${payload.unitTitle}`),
              kind: payload.kind,
              level: String(data.level || payload.level),
              difficulty: payload.difficulty,
              allowOutOfLevelVocab: payload.allowOutOfLevelVocab,
              readingPassageJp: data.readingPassageJp ? String(data.readingPassageJp) : '',
              readingPassageVi: data.readingPassageVi ? String(data.readingPassageVi) : '',
              questions: normalizedQuestions,
              questionCount: normalizedQuestions.length,
              model: String(data.model || 'gemini'),
              source: String(data.source || 'GEMINI_LIVE'),
              latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined
            };
          }
        }
      }
    } catch {
      // Fallback gracefully when backend/network is offline
    }

    return buildLocalFallbackChallenge(payload);
  }
};

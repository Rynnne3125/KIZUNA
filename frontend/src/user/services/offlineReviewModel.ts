import type { Milestone } from '../types/kizuna';
import type { ReviewMistake } from './offlineReviewHistory';

export interface OfflineReviewRecommendation {
  lesson: Milestone;
  score: number;
  matchedTerms: string[];
}

const BM25_K1 = 1.2;
const BM25_B = 0.75;

const VI_STOPWORDS = new Set([
  'la', 'va', 'cua', 'cho', 'voi', 'trong', 'tren', 'duoi', 'tu', 'den', 'khi',
  'nay', 'kia', 'do', 'co', 'khong', 'duoc', 'bi', 'cac', 'nhung', 'mot', 'hai',
  'ba', 'bon', 'nam', 'cau', 'hoi', 'dap', 'an', 'dung', 'sai', 'chon', 'da',
  'giai', 'thich', 'nghia', 'viet', 'nhat', 'ngu', 'phap', 'vung', 'phan', 'bai',
  'de', 'thi', 'hay', 'hoac', 'nhu', 'the', 'nao', 'sao', 'vi', 'nen', 'se'
]);

const KANJI_RE = /[\u4E00-\u9FAF]/g;
const KANA_RUN_RE = /[\u3040-\u309F\u30A0-\u30FF]{2,}/g;
const GRAMMAR_PAT_RE = /[〜~][\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]{1,8}/g;
const WORD_RE = /[a-z0-9]{2,}/g;

function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function tokenizeJapaneseAndVietnamese(text: string): {
  tokens: string[];
  displayMap: Map<string, string>;
  kanjiSet: Set<string>;
  grammarSet: Set<string>;
} {
  const tokens: string[] = [];
  const displayMap = new Map<string, string>();
  const kanjiSet = new Set<string>();
  const grammarSet = new Set<string>();
  if (!text) return { tokens, displayMap, kanjiSet, grammarSet };

  const push = (key: string, label: string, weight = 1) => {
    for (let i = 0; i < weight; i++) tokens.push(key);
    if (!displayMap.has(key)) displayMap.set(key, label);
  };

  // 1. Kanji characters (strong signal for Japanese vocabulary/meaning)
  const kanjiMatches = text.match(KANJI_RE);
  if (kanjiMatches) {
    for (const ch of kanjiMatches) {
      kanjiSet.add(ch);
      push(`kj:${ch}`, ch, 2);
    }
    for (let i = 0; i < kanjiMatches.length - 1; i++) {
      const bg = kanjiMatches[i] + kanjiMatches[i + 1];
      push(`kbg:${bg}`, bg, 2);
    }
  }

  // 2. Grammar patterns prefixed by 〜 / ~
  const grammarMatches = text.match(GRAMMAR_PAT_RE);
  if (grammarMatches) {
    for (const pat of grammarMatches) {
      const clean = pat.replace(/^[〜~]/, '');
      if (clean.length >= 1) {
        grammarSet.add(clean);
        push(`gr:${clean}`, `〜${clean}`, 3);
      }
    }
  }

  // 3. Kana bigrams & trigrams (captures particles/conjugations without shipping a neural model)
  const kanaRuns = text.match(KANA_RUN_RE);
  if (kanaRuns) {
    for (const run of kanaRuns) {
      if (run.length <= 4) {
        push(`kn:${run}`, run, 1);
      }
      for (let i = 0; i <= run.length - 2; i++) {
        const bg = run.slice(i, i + 2);
        push(`k2:${bg}`, bg, 1);
      }
      for (let i = 0; i <= run.length - 3; i++) {
        const tg = run.slice(i, i + 3);
        push(`k3:${tg}`, tg, 2);
      }
    }
  }

  // 4. Accent-normalized Vietnamese / Latin terms
  const normalized = stripVietnameseDiacritics(text);
  const wordMatches = normalized.match(WORD_RE);
  if (wordMatches) {
    for (const w of wordMatches) {
      if (!VI_STOPWORDS.has(w)) {
        push(`vi:${w}`, w, 1);
      }
    }
  }

  return { tokens, displayMap, kanjiSet, grammarSet };
}

function getLessonText(lesson: Milestone): string {
  return [
    lesson.title,
    lesson.grammarSummary,
    lesson.canDoGoal,
    lesson.communicationContext
  ]
    .filter(Boolean)
    .join('\n');
}

function detectLessonLevel(lesson: Milestone): string {
  const raw = String((lesson as any).jlptLevel || (lesson as any).jlpt_level || lesson.id || '').toUpperCase();
  const minnaMatch = raw.match(/MS_MINNA_B(\d+)/);
  if (minnaMatch) {
    return Number(minnaMatch[1]) <= 25 ? 'N5' : 'N4';
  }
  for (const lvl of ['N1', 'N2', 'N3', 'N4', 'N5']) {
    if (raw.includes(lvl)) return lvl;
  }
  return '';
}

/**
 * Ranks unlocked lessons against saved placement/review mistakes using pure TypeScript
 * Okapi BM25 over Kanji, Kana n-grams, grammar patterns, and Vietnamese tokens.
 * Replaces the ~120MB+ WASM multilingual-e5-small bundle with 0 KB download and <2 ms offline latency.
 */
export async function rankOfflineReview(
  mistakes: ReviewMistake[],
  lessons: Milestone[]
): Promise<OfflineReviewRecommendation[]> {
  if (!mistakes.length || !lessons.length) return [];

  const docs = lessons.map(lesson => {
    const parsed = tokenizeJapaneseAndVietnamese(getLessonText(lesson));
    const tf = new Map<string, number>();
    for (const tok of parsed.tokens) {
      tf.set(tok, (tf.get(tok) ?? 0) + 1);
    }
    return {
      lesson,
      tf,
      length: parsed.tokens.length || 1,
      displayMap: parsed.displayMap,
      kanjiSet: parsed.kanjiSet,
      grammarSet: parsed.grammarSet,
      level: detectLessonLevel(lesson)
    };
  });

  const docCount = docs.length;
  const avgDocLen = docs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, docCount);
  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const term of doc.tf.keys()) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const queries = mistakes.map(item => ({
    level: String(item.level || '').toUpperCase(),
    ...tokenizeJapaneseAndVietnamese(`${item.level} ${item.text}`)
  }));

  const scored: OfflineReviewRecommendation[] = [];

  for (const doc of docs) {
    let bestScore = 0;
    const matchedLabelSet = new Set<string>();

    for (const q of queries) {
      const uniqueTerms = new Set(q.tokens);
      let qScore = 0;

      for (const term of uniqueTerms) {
        const freq = doc.tf.get(term);
        if (!freq) continue;
        const docFreq = df.get(term) ?? 1;
        const idf = Math.log(1 + (docCount - docFreq + 0.5) / (docFreq + 0.5));
        const denom = freq + BM25_K1 * (1 - BM25_B + (BM25_B * doc.length) / Math.max(1, avgDocLen));
        qScore += idf * ((freq * (BM25_K1 + 1)) / denom);

        if (term.startsWith('gr:') || term.startsWith('kj:') || term.startsWith('kbg:')) {
          const label = doc.displayMap.get(term);
          if (label && matchedLabelSet.size < 4) matchedLabelSet.add(label);
        }
      }

      // Bonus for matching JLPT level directly
      if (q.level && doc.level === q.level) {
        qScore += 1.5;
      }

      // Bonus when mistake references an exact grammar pattern summary inside the lesson
      for (const pat of doc.grammarSet) {
        if (pat.length >= 2 && q.tokens.includes(`gr:${pat}`)) {
          qScore += 2.5;
        }
      }

      if (qScore > bestScore) {
        bestScore = qScore;
      }
    }

    if (bestScore > 0) {
      scored.push({
        lesson: doc.lesson,
        score: Number(bestScore.toFixed(3)),
        matchedTerms: Array.from(matchedLabelSet).slice(0, 3)
      });
    }
  }

  // Fallback to first matching-level lessons if zero lexical overlap exists
  if (scored.length === 0) {
    const targetLevel = String(mistakes[0]?.level || '').toUpperCase();
    return lessons
      .filter(l => !targetLevel || detectLessonLevel(l) === targetLevel)
      .slice(0, 3)
      .map(lesson => ({ lesson, score: 0, matchedTerms: [] }));
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 3);
}

export async function recommendOfflineReview(
  mistakes: ReviewMistake[],
  lessons: Milestone[]
): Promise<Milestone[]> {
  const ranked = await rankOfflineReview(mistakes, lessons);
  return ranked.map(item => item.lesson);
}

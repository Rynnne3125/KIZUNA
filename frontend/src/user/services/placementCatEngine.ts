import type { DiagnosticQuestion, PlacementLevel } from '../data/placementQuestionBank';

/**
 * 2PL Item Response Theory (IRT) & Computerized Adaptive Testing (CAT) engine.
 * Estimates continuous learner ability theta in [-3.0, +3.0] via Expected A Posteriori (EAP)
 * integration over a Gaussian prior N(0, 1), and selects the next highest Fisher-information item.
 */
export interface IrtItemParams {
  /** Discrimination parameter (a > 0). */
  a: number;
  /** Difficulty parameter (b in [-3, +3]). */
  b: number;
}

export interface CatResponse {
  questionId: string;
  level: PlacementLevel;
  category: DiagnosticQuestion['category'];
  correct: boolean;
  params: IrtItemParams;
}

export interface CatState {
  theta: number;
  se: number;
  responses: CatResponse[];
  bySkill: Partial<Record<DiagnosticQuestion['category'], { theta: number; se: number; count: number }>>;
}

const LEVEL_DIFFICULTY_PRIOR: Record<PlacementLevel, number> = {
  N5: -1.6,
  N4: -0.7,
  N3: 0.15,
  N2: 1.0,
  N1: 1.85
};

const CATEGORY_DIFFICULTY_OFFSET: Record<DiagnosticQuestion['category'], number> = {
  alphabet: -0.4,
  vocabulary: -0.1,
  grammar: 0.05,
  kanji: 0.15,
  reading: 0.35
};

const THETA_GRID: number[] = Array.from({ length: 61 }, (_, i) => -3.0 + i * 0.1);

function normalPrior(theta: number): number {
  return Math.exp(-0.5 * theta * theta);
}

export function deriveItemParams(question: DiagnosticQuestion): IrtItemParams {
  const bBase = LEVEL_DIFFICULTY_PRIOR[question.level] ?? 0;
  const bOffset = CATEGORY_DIFFICULTY_OFFSET[question.category] ?? 0;
  const b = Math.max(-2.8, Math.min(2.8, Number((bBase + bOffset).toFixed(2))));
  const a = question.category === 'reading' ? 1.35 : question.category === 'grammar' ? 1.2 : 1.05;
  return { a, b };
}

export function irtProbability(theta: number, params: IrtItemParams): number {
  const z = params.a * (theta - params.b);
  const clamped = Math.max(-18, Math.min(18, z));
  return 1 / (1 + Math.exp(-clamped));
}

export function fisherInformation(theta: number, params: IrtItemParams): number {
  const p = irtProbability(theta, params);
  return params.a * params.a * p * (1 - p);
}

export function estimateAbilityEap(responses: Pick<CatResponse, 'correct' | 'params'>[]): {
  theta: number;
  se: number;
} {
  if (responses.length === 0) {
    return { theta: 0, se: 1 };
  }

  let weightSum = 0;
  let weightedTheta = 0;
  const weights: number[] = [];

  for (const theta of THETA_GRID) {
    let logLik = 0;
    for (const r of responses) {
      const p = Math.max(1e-6, Math.min(1 - 1e-6, irtProbability(theta, r.params)));
      logLik += r.correct ? Math.log(p) : Math.log(1 - p);
    }
    const w = normalPrior(theta) * Math.exp(logLik);
    weights.push(w);
    weightSum += w;
    weightedTheta += w * theta;
  }

  if (weightSum <= 0 || !Number.isFinite(weightSum)) {
    return { theta: 0, se: 1 };
  }

  const mean = weightedTheta / weightSum;
  let variance = 0;
  for (let i = 0; i < THETA_GRID.length; i++) {
    const diff = THETA_GRID[i] - mean;
    variance += (weights[i] / weightSum) * diff * diff;
  }
  return {
    theta: Number(mean.toFixed(3)),
    se: Number(Math.sqrt(Math.max(0.01, variance)).toFixed(3))
  };
}

export function computeCatState(responses: CatResponse[]): CatState {
  const global = estimateAbilityEap(responses);
  const bySkill: CatState['bySkill'] = {};
  const categories = new Set(responses.map(r => r.category));
  for (const cat of categories) {
    const group = responses.filter(r => r.category === cat);
    const est = estimateAbilityEap(group);
    bySkill[cat] = { theta: est.theta, se: est.se, count: group.length };
  }
  return { theta: global.theta, se: global.se, responses, bySkill };
}

export function selectNextAdaptiveQuestion(
  pool: DiagnosticQuestion[],
  state: CatState
): DiagnosticQuestion | null {
  const answeredIds = new Set(state.responses.map(r => r.questionId));
  const remaining = pool.filter(q => !answeredIds.has(q.id));
  if (remaining.length === 0) return null;

  let bestItem: DiagnosticQuestion | null = null;
  let bestScore = -1;

  for (const item of remaining) {
    const params = deriveItemParams(item);
    const info = fisherInformation(state.theta, params);
    // Slight diversity bonus for under-sampled skills
    const skillCount = state.bySkill[item.category]?.count ?? 0;
    const score = info + (skillCount === 0 ? 0.15 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }
  return bestItem;
}

export function shouldStopCat(
  state: CatState,
  minQuestions = 6,
  maxQuestions = 15,
  targetSe = 0.45
): boolean {
  if (state.responses.length >= maxQuestions) return true;
  if (state.responses.length < minQuestions) return false;
  return state.se <= targetSe;
}

export function mapThetaToJlptLevel(theta: number): PlacementLevel {
  if (theta >= 1.45) return 'N1';
  if (theta >= 0.6) return 'N2';
  if (theta >= -0.25) return 'N3';
  if (theta >= -1.15) return 'N4';
  return 'N5';
}

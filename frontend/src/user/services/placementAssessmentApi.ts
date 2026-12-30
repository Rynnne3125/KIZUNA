import type { DiagnosticQuestion, PlacementLevel } from '../data/placementQuestionBank';

export interface PlacementTierScore {
  level: PlacementLevel;
  correct: number;
  total: number;
  skills: { category: DiagnosticQuestion['category']; correct: number; total: number }[];
}

export interface PlacementCandidate {
  id: string;
  level: PlacementLevel;
  stageTitle: string;
  title: string;
  goal: string;
}

export interface PlacementAiAssessment {
  grades?: string;
  confidence: 'LOW' | 'MODERATE' | 'HIGH';
  milestoneId: string;
  model: string;
  latencyMs: number;
}

export const PLACEMENT_CONFIDENCE_LABELS = {
  LOW: 'Thấp',
  MODERATE: 'Vừa',
  HIGH: 'Cao'
} satisfies Record<PlacementAiAssessment['confidence'], string>;

const endpoint = import.meta.env.VITE_PLACEMENT_API_URL || '/api/v1/placement/assessment';

function readBackendJwt(): string | null {
  try {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('kizuna_backend_jwt') : null;
    return token && token.includes('.') ? token : null;
  } catch {
    return null;
  }
}

/**
 * Call the backend placement endpoint with anonymized tier/skill summaries and candidate lessons.
 * Returns null cleanly when offline, unauthenticated, unconfigured, or when the response fails whitelist checks.
 */
export async function assessPlacement(
  levels: PlacementTierScore[],
  candidates: PlacementCandidate[],
  answers?: { level: PlacementLevel; category: DiagnosticQuestion['category']; selected: string; expected: string }[]
): Promise<PlacementAiAssessment | null> {
  if (!levels.length || !candidates.length || navigator.onLine === false) return null;
  try {
    const jwt = readBackendJwt();
    if (!jwt) return null;
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwt}`
      },
      body: JSON.stringify({ levels, candidates, answers }),
      signal: AbortSignal.timeout(17000)
    });
    if (!response.ok) return null;
    const result = await response.json();
    if (answers && result?.grades !== answers.map(a => a.selected === a.expected ? '1' : '0').join('')) return null;
    if (Object.prototype.hasOwnProperty.call(PLACEMENT_CONFIDENCE_LABELS, result?.confidence) &&
        candidates.some(candidate => candidate.id === result.milestoneId) &&
        typeof result.model === 'string' && Number.isFinite(result.latencyMs) && result.latencyMs >= 0) {
      return { confidence: result.confidence, milestoneId: result.milestoneId, model: result.model, latencyMs: result.latencyMs,
        ...(answers ? { grades: result.grades } : {}) };
    }
  } catch {
    // Placement and local sync still work if the optional assessment API is unavailable.
  }
  return null;
}

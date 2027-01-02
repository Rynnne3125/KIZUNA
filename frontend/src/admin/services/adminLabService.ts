import { fetchWithBackendJwt } from '../../user/services/backendFetch';

export type LabContentKind =
  | 'FALSE_FRIEND'
  | 'READING_SAMPLE'
  | 'RELATED_KANJI'
  | 'ERROR_DETECT'
  | 'PITCH_ACCENT';

export interface LabItemRecord {
  id: string;
  kind: LabContentKind;
  level?: string;
  word?: string;
  reading?: string;
  sinoVi?: string;
  vietnameseTrap?: string;
  trueMeaningVi?: string;
  exampleJp?: string;
  exampleVi?: string;
  tipVi?: string;
  title?: string;
  text?: string;
  kanji?: string;
  meaningVi?: string;
  relatedWords?: string[];
  relationNoteVi?: string;
  priorityBoost?: number;
  errorType?: string;
  errorTypeLabel?: string;
  peerName?: string;
  contextVi?: string;
  buggySentenceJp?: string;
  expectedSentenceJp?: string;
  expectedKeywordsVi?: string[];
  ruleSummaryVi?: string;
  contrastWord?: string;
  contrastMeaningVi?: string;
  morae?: string[];
  pattern?: number[];
  patternLabel?: string;
  targetCurve?: number[];
  vietnameseTrapVi?: string;
  updatedBy?: string;
  updatedAt?: number;
}

export interface LabEvaluationEntry {
  id: string;
  category: string;
  source: string;
  itemId: string;
  itemLabel: string;
  username: string;
  userInput: string;
  explanationVi?: string;
  score: number;
  maxScore: number;
  passed: boolean;
  feedbackVi: string;
  engine: string;
  createdAt: string;
}

export interface LabEvaluationsPayload {
  summary: {
    totalEvaluations: number;
    passedCount: number;
    passRatePct: number;
    avgScore: number;
    byEngine: Record<string, number>;
  };
  items: LabEvaluationEntry[];
  practiceOverview?: {
    countsBySkill?: Record<string, number>;
    avgScoreBySkill?: Record<string, number>;
  };
  recentSpeakingSessions?: Array<{
    id: string;
    username: string;
    title: string;
    scorePercent: number;
    weakItems?: string[];
    createdAt: string;
  }>;
}

export interface LabEvaluatePreviewResult {
  challengeId: string;
  auditScore: number;
  passed: boolean;
  typeCorrect: boolean;
  sentenceFixed: boolean;
  explanationOk: boolean;
  expectedSentenceJp: string;
  ruleSummaryVi: string;
  auditorFeedbackVi: string;
  auditorEngine: string;
  remainingSentenceErrors?: string[];
  aiReviewVi?: string;
  aiModel?: string;
  aiReviewNotice?: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function parseEnv<T>(res: Response): Promise<T> {
  const env = await res.json().catch(() => null);
  if (!res.ok) throw new Error(env?.message || `HTTP ${res.status}`);
  return env?.data as T;
}

export const adminLabService = {
  async listByKind(kind: LabContentKind): Promise<LabItemRecord[]> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/lab/content?kind=${encodeURIComponent(kind)}`);
    const data = await parseEnv<LabItemRecord[]>(res);
    return Array.isArray(data) ? data : [];
  },

  async create(payload: Omit<LabItemRecord, 'id'>): Promise<LabItemRecord> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/lab/content`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return parseEnv<LabItemRecord>(res);
  },

  async update(id: string, payload: Omit<LabItemRecord, 'id'>): Promise<LabItemRecord> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/lab/content/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return parseEnv<LabItemRecord>(res);
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/lab/content/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    await parseEnv(res);
  },

  async getEvaluations(category = 'ALL', limit = 50): Promise<LabEvaluationsPayload> {
    const res = await fetchWithBackendJwt(
      `${API_BASE}/api/v1/admin/lab/evaluations?category=${encodeURIComponent(category)}&limit=${limit}`
    );
    return parseEnv<LabEvaluationsPayload>(res);
  },

  async evaluatePreview(payload: {
    challengeId: string;
    selectedErrorType: string;
    correctedSentenceJp: string;
    explanationVi: string;
    useAi: boolean;
  }): Promise<LabEvaluatePreviewResult> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/lab/evaluate-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return parseEnv<LabEvaluatePreviewResult>(res);
  }
};

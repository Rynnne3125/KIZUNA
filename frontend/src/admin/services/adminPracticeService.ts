import { fetchWithBackendJwt } from '../../user/services/backendFetch';

export interface SampleDialogueLineDto {
  speaker: 'female' | 'male';
  speakerName: string;
  textJp: string;
  readingJp: string;
  meaningVi: string;
  focusTag: string;
}

export interface SampleDialogueCacheDto {
  id: string;
  milestoneId: string;
  scenarioTitle: string;
  scenarioSummaryVi: string;
  lines: SampleDialogueLineDto[];
  coachMode: string;
  lockedByAdmin: boolean;
  updatedBy: string;
  updatedAt: string;
  updatedAtMs: number;
}

export interface PracticeSessionDto {
  id: string;
  userId: string;
  username: string;
  skill: 'LISTENING' | 'SPEAKING' | 'VOCAB_WRITING' | 'KANJI_WRITING' | 'ROLEPLAY';
  level?: string;
  refId?: string;
  title: string;
  scorePercent: number;
  totalItems: number;
  correctItems: number;
  weakItems: string[];
  notes?: string;
  turns?: Array<{ role: string; text: string }>;
  coachMode?: string;
  durationSeconds?: number;
  createdAt: string;
  createdAtMs: number;
}

export interface PracticeOverviewDto {
  totalSessions: number;
  countsBySkill: Record<string, number>;
  avgScoreBySkill: Record<string, number>;
  topWeakItems: Array<{ item: string; count: number }>;
  sampleDialogueCacheCount: number;
  ttsStatus: {
    provider?: string;
    voicevoxEnabled?: boolean;
    voicevoxBaseUrl?: string;
    femaleSpeakerId?: number;
    maleSpeakerId?: number;
    memoryCacheEntries?: number;
    diskCacheFiles?: number;
  };
  aiStatus: {
    geminiConfigured?: boolean;
    geminiModel?: string;
    localLlmEnabled?: boolean;
    localLlmModel?: string;
  };
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function parseJson<T>(res: Response): Promise<T> {
  const env = await res.json();
  if (!res.ok) throw new Error(env?.message || `HTTP ${res.status}`);
  return env.data as T;
}

export const adminPracticeService = {
  async getOverview(): Promise<PracticeOverviewDto> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/overview`);
    return parseJson<PracticeOverviewDto>(res);
  },

  async listSampleDialogues(
    search = '',
    milestoneId = '',
    exactMilestone = false,
    includeCurated = false
  ): Promise<SampleDialogueCacheDto[]> {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (milestoneId.trim()) params.set('milestoneId', milestoneId.trim());
    if (exactMilestone) params.set('exactMilestone', 'true');
    if (includeCurated) params.set('includeCurated', 'true');
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/sample-dialogues${q}`);
    return parseJson<SampleDialogueCacheDto[]>(res);
  },

  async createSampleDialogue(payload: {
    milestoneId: string;
    scenarioTitle: string;
    scenarioSummaryVi: string;
    lines: SampleDialogueLineDto[];
    lockedByAdmin: boolean;
  }): Promise<SampleDialogueCacheDto> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/sample-dialogues`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return parseJson<SampleDialogueCacheDto>(res);
  },

  async updateSampleDialogue(
    id: string,
    payload: {
      milestoneId: string;
      scenarioTitle: string;
      scenarioSummaryVi: string;
      lines: SampleDialogueLineDto[];
      lockedByAdmin: boolean;
    }
  ): Promise<SampleDialogueCacheDto> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/sample-dialogues/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return parseJson<SampleDialogueCacheDto>(res);
  },

  async deleteSampleDialogue(id: string): Promise<void> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/sample-dialogues/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    await parseJson(res);
  },

  async listSessions(skill = 'ALL', search = ''): Promise<PracticeSessionDto[]> {
    const params = new URLSearchParams();
    if (skill && skill !== 'ALL') params.set('skill', skill);
    if (search.trim()) params.set('search', search.trim());
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/sessions${q}`);
    return parseJson<PracticeSessionDto[]>(res);
  },

  async updateSession(
    id: string,
    payload: { title?: string; scorePercent?: number; notes?: string; weakItems?: string[] }
  ): Promise<PracticeSessionDto> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/sessions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return parseJson<PracticeSessionDto>(res);
  },

  async deleteSession(id: string): Promise<void> {
    const res = await fetchWithBackendJwt(`${API_BASE}/api/v1/admin/practice/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    await parseJson(res);
  }
};

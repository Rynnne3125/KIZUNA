import { authService } from './authService';
import { fetchWithBackendJwt } from './backendFetch';

export type PracticeSkill =
  | 'LISTENING'
  | 'SPEAKING'
  | 'VOCAB_WRITING'
  | 'KANJI_WRITING'
  | 'ROLEPLAY';

export interface PracticeSessionPayload {
  skill: PracticeSkill;
  level?: string;
  refId?: string;
  title: string;
  scorePercent: number;
  totalItems: number;
  correctItems: number;
  weakItems?: string[];
  notes?: string;
  turns?: Array<{ role: string; text: string }>;
  coachMode?: string;
  durationSeconds?: number;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const practiceSessionService = {
  /**
   * Saves a compact summary of a completed practice session to Firestore via Spring Boot.
   * No audio blobs are uploaded and no extra AI calls are triggered.
   */
  async recordSession(payload: PracticeSessionPayload): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    const user = authService.getCurrentUser();
    if (!user?.id) return false;

    try {
      const safeBody = {
        ...payload,
        title: (payload.title || 'Buổi luyện tập').slice(0, 220),
        scorePercent: Math.max(0, Math.min(100, Math.round(payload.scorePercent))),
        weakItems: (payload.weakItems || []).filter(Boolean).slice(0, 20),
        turns: (payload.turns || []).slice(-12).map(t => ({
          role: t.role.slice(0, 20),
          text: (t.text || '').slice(0, 300)
        })),
        notes: payload.notes ? payload.notes.slice(0, 600) : undefined
      };
      const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/user/practice-sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(safeBody),
        signal: AbortSignal.timeout(8000)
      });
      return res.ok;
    } catch {
      return false;
    }
  }
};

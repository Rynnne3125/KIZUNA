import { authService } from './authService';

export interface ArenaQuizSetSummary {
  id: string;
  title: string;
  description: string;
  level: string;
  questionCount: number;
  secondsPerQuestion: number;
  vocabCount: number;
  kanjiCount: number;
  grammarCount: number;
  waitingRoomsCount: number;
}

export interface ArenaOpenRoom {
  id: string;
  roomCode: string;
  quizSetId: string;
  quizTitle: string;
  level: string;
  hostUsername: string;
  isHost?: boolean;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  questionCount: number;
  secondsPerQuestion: number;
  participantCount: number;
  readyCount: number;
}

export interface ArenaParticipantRow {
  rank: number;
  userId: string;
  username: string;
  fullName: string;
  isHost: boolean;
  ready: boolean;
  score: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  bestStreak: number;
  answeredCount: number;
  finished: boolean;
  avgResponseTimeMs: number;
}

export interface ArenaQuestionView {
  id: string;
  index: number;
  total: number;
  itemType: 'VOCABULARY' | 'KANJI' | 'GRAMMAR' | string;
  prompt: string;
  options: Array<{ id: string; label: string }>;
}

export interface ArenaAnswerRecord {
  questionId: string;
  itemId: string;
  itemType: string;
  prompt: string;
  selectedOptionId: string;
  selectedLabel: string;
  correctOptionId: string;
  correctLabel: string;
  correct: boolean;
  responseTimeMs: number;
  pointsAwarded: number;
  explanation: string;
}

export interface ArenaRoomSnapshot {
  id: string;
  roomCode: string;
  quizSetId: string;
  quizTitle: string;
  level: string;
  hostUserId: string;
  hostUsername: string;
  isHost: boolean;
  solo?: boolean;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  secondsPerQuestion: number;
  questionCount: number;
  participants: ArenaParticipantRow[];
  readyCount: number;
  currentQuestion: ArenaQuestionView | null;
  me?: {
    ready: boolean;
    score: number;
    correctCount: number;
    wrongCount: number;
    streak: number;
    bestStreak: number;
    answeredCount: number;
    finished: boolean;
  };
  errorAnalysis?: {
    categoryBreakdown: Array<{ itemType: string; correct: number; total: number }>;
    missedQuestions: ArenaAnswerRecord[];
    accuracyPct: number;
    avgResponseTimeMs: number;
  };
}

export interface ArenaSubmitResult {
  correct: boolean;
  correctOptionId: string;
  correctLabel: string;
  explanation: string;
  pointsAwarded: number;
  updatedScore: number;
  streak: number;
  participantFinished: boolean;
  roomFinished: boolean;
  room: ArenaRoomSnapshot;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function authHeaders(): HeadersInit {
  const jwt = authService.getBackendJwt();
  return {
    'Content-Type': 'application/json',
    ...(jwt ? { Authorization: `Bearer ${jwt}` } : {})
  };
}

async function parseEnvelope<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.message || `HTTP ${res.status}`);
  }
  return json?.data as T;
}

export const communityArenaService = {
  async listPublishedSets(): Promise<ArenaQuizSetSummary[]> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/sets`, { headers: authHeaders() });
    return (await parseEnvelope<ArenaQuizSetSummary[]>(res)) || [];
  },

  async listOpenRooms(): Promise<ArenaOpenRoom[]> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms`, { headers: authHeaders() });
    return (await parseEnvelope<ArenaOpenRoom[]>(res)) || [];
  },

  async createRoom(quizSetId: string, autoStartSolo = false): Promise<ArenaRoomSnapshot> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ quizSetId, autoStartSolo })
    });
    return parseEnvelope<ArenaRoomSnapshot>(res);
  },

  async finishRoom(roomId: string): Promise<ArenaRoomSnapshot> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/${encodeURIComponent(roomId)}/finish`, {
      method: 'POST',
      headers: authHeaders()
    });
    return parseEnvelope<ArenaRoomSnapshot>(res);
  },

  async closeRoom(roomId: string): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/${encodeURIComponent(roomId)}`, {
      method: 'DELETE',
      headers: authHeaders()
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      throw new Error(json?.message || `HTTP ${res.status}`);
    }
  },

  async joinRoom(roomCode: string): Promise<ArenaRoomSnapshot> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/join`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ roomCode })
    });
    return parseEnvelope<ArenaRoomSnapshot>(res);
  },

  async getRoom(roomId: string): Promise<ArenaRoomSnapshot> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/${encodeURIComponent(roomId)}`, {
      headers: authHeaders()
    });
    return parseEnvelope<ArenaRoomSnapshot>(res);
  },

  async toggleReady(roomId: string, ready?: boolean): Promise<ArenaRoomSnapshot> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/${encodeURIComponent(roomId)}/ready`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(ready === undefined ? {} : { ready })
    });
    return parseEnvelope<ArenaRoomSnapshot>(res);
  },

  async startRoom(roomId: string): Promise<ArenaRoomSnapshot> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/${encodeURIComponent(roomId)}/start`, {
      method: 'POST',
      headers: authHeaders()
    });
    return parseEnvelope<ArenaRoomSnapshot>(res);
  },

  async submitAnswer(roomId: string, payload: { questionId: string; selectedOptionId: string; responseTimeMs: number }): Promise<ArenaSubmitResult> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/${encodeURIComponent(roomId)}/answer`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload)
    });
    return parseEnvelope<ArenaSubmitResult>(res);
  },

  async saveWeakToSrs(roomId: string): Promise<number> {
    const res = await fetch(`${API_BASE_URL}/api/v1/arena/rooms/${encodeURIComponent(roomId)}/save-weak-to-srs`, {
      method: 'POST',
      headers: authHeaders()
    });
    const data = await parseEnvelope<{ savedCount: number }>(res);
    return data?.savedCount ?? 0;
  }
};

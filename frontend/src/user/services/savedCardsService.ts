import { authService } from './authService';
import { fetchWithBackendJwt, formatBackendErrorMessage } from './backendFetch';
import type { GrammarItem, KanjiItem, VocabularyItem } from '../types/kizuna';

export type SrsCardType = 'VOCABULARY' | 'GRAMMAR' | 'KANJI';
export type SrsCardSource = 'SAVED' | 'UNLEARNED' | 'KNOWLEDGE_GRAPH' | 'IMMERSION' | string;

export interface SavedSrsCard {
  id: string;
  userId: string;
  itemType: SrsCardType;
  itemId: string;
  repetitionLevel: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewDate?: number | null;
  failedCount: number;
  failedQueue: boolean;
  isFailedQueue?: boolean;
  lastReviewQuality: number;
  algorithm?: string;
  difficulty?: number;
  stability?: number;
  retrievability?: number;
  learningStep?: number;
  lastReviewAt?: number | null;
  source?: SrsCardSource | null;
  title?: string | null;
  subtitle?: string | null;
  meaningVi?: string | null;
  exampleJp?: string | null;
  exampleVi?: string | null;
  level?: string | null;
  createdAt?: number | null;
}

export interface SaveSrsCardPayload {
  itemId: string;
  itemType: SrsCardType;
  source?: SrsCardSource;
  title?: string;
  subtitle?: string;
  meaningVi?: string;
  exampleJp?: string;
  exampleVi?: string;
  level?: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export const SRS_UPDATED_EVENT = 'kizuna_srs_updated';

function notifySrsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SRS_UPDATED_EVENT));
  }
}

export function isCardFailed(card: SavedSrsCard): boolean {
  return Boolean(card.failedQueue || card.isFailedQueue);
}

export function isCardDue(card: SavedSrsCard, nowMs = Date.now()): boolean {
  if (isCardFailed(card)) return true;
  if (typeof card.nextReviewDate === 'number') {
    return card.nextReviewDate <= nowMs;
  }
  return card.repetitionLevel === 0;
}

export function buildVocabCardPayload(
  item: VocabularyItem,
  source: SrsCardSource = 'SAVED',
  fallbackLevel?: string
): SaveSrsCardPayload {
  return {
    itemId: item.id,
    itemType: 'VOCABULARY',
    source,
    title: item.term || item.kanji || '',
    subtitle: item.reading || item.hiragana || '',
    meaningVi: item.vietnameseMeaning || item.meaning_vi || '',
    exampleJp: item.exampleSentenceJp || '',
    exampleVi: item.exampleSentenceVi || '',
    level: item.jlptLevel || item.level || fallbackLevel || ''
  };
}

export function buildGrammarCardPayload(
  item: GrammarItem,
  source: SrsCardSource = 'SAVED',
  fallbackLevel?: string
): SaveSrsCardPayload {
  const firstExample = item.examples?.[0];
  return {
    itemId: item.id,
    itemType: 'GRAMMAR',
    source,
    title: item.pattern || '',
    subtitle: item.structure || '',
    meaningVi: item.titleVi || item.explanation || '',
    exampleJp: item.masterExampleJp || firstExample?.sentence || '',
    exampleVi: item.masterExampleVi || firstExample?.translation || '',
    level: item.jlptLevel || item.level || fallbackLevel || ''
  };
}

export function buildKanjiCardPayload(
  item: KanjiItem,
  source: SrsCardSource = 'SAVED',
  fallbackLevel?: string
): SaveSrsCardPayload {
  const firstComp = item.exampleCompounds?.[0];
  const compWord = firstComp?.word || firstComp?.compound || '';
  const compJp = compWord
    ? `${compWord}${firstComp?.reading ? ` (${firstComp.reading})` : ''}`
    : '';
  return {
    itemId: item.id,
    itemType: 'KANJI',
    source,
    title: item.kanji || item.character || '',
    subtitle: [item.sinoVietnamese, item.onyomi, item.kunyomi].filter(Boolean).join(' · '),
    meaningVi: item.vietnameseMeaning || item.meaning_vi || '',
    exampleJp: compJp,
    exampleVi: firstComp?.meaning || '',
    level: item.jlptLevel || item.level || fallbackLevel || ''
  };
}

async function parseData<T>(res: Response, featureLabel: string): Promise<T> {
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const env = await res.json();
  if (!env || env.data === undefined) {
    throw new Error(`Invalid response for ${featureLabel}`);
  }
  return env.data as T;
}

export function formatSrsError(err: unknown, featureLabel = 'danh sách thẻ ôn tập'): string {
  return formatBackendErrorMessage(
    err,
    'Phiên xác thực máy chủ (Backend JWT) đã hết hạn hoặc chưa được tạo. Vui lòng đăng xuất và đăng nhập lại.',
    featureLabel
  );
}

export const savedCardsService = {
  async getAllCards(): Promise<SavedSrsCard[]> {
    if (!authService.getCurrentUser()) return [];
    const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/user/srs/all`);
    return parseData<SavedSrsCard[]>(res, 'tất cả thẻ ôn tập');
  },

  async getDueCards(): Promise<SavedSrsCard[]> {
    if (!authService.getCurrentUser()) return [];
    const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/user/srs/today`);
    return parseData<SavedSrsCard[]>(res, 'thẻ cần ôn hôm nay');
  },

  async saveCard(payload: SaveSrsCardPayload): Promise<SavedSrsCard> {
    const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/user/srs/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const saved = await parseData<SavedSrsCard>(res, 'lưu thẻ ôn tập');
    notifySrsUpdated();
    return saved;
  },

  async removeCard(itemId: string): Promise<string> {
    const res = await fetchWithBackendJwt(
      `${API_BASE_URL}/api/v1/user/srs/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' }
    );
    const removed = await parseData<string>(res, 'xóa thẻ đã lưu');
    notifySrsUpdated();
    return removed;
  },

  async reviewCard(itemId: string, quality: 0 | 1 | 2 | 3 | 4 | 5): Promise<SavedSrsCard> {
    const res = await fetchWithBackendJwt(
      `${API_BASE_URL}/api/v1/user/srs/${encodeURIComponent(itemId)}/review`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quality, algorithm: 'FSRS5' })
      }
    );
    const updated = await parseData<SavedSrsCard>(res, 'đánh giá thẻ ôn tập');
    notifySrsUpdated();
    return updated;
  }
};

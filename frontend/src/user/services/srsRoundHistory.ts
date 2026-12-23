import { useEffect, useState } from 'react';
import type { SrsCardItem } from '../components/roadmap/quest/questTypes';

export interface SrsRoundSummary {
  lessonTitle: string;
  mastered: number;
  total: number;
  milestoneId?: string;
  cardsToReview?: SrsCardItem[];
}

const storageKey = (userId: string) => `kizuna_last_srs_round_${userId}`;
const roundChanged = 'kizuna_srs_round_changed';
const roundsInMemory = new Map<string, SrsRoundSummary>();

export function saveSrsRound(userId: string, summary: SrsRoundSummary) {
  roundsInMemory.set(userId, summary);
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(summary));
  } catch {
    // Keep the new result available for the open tab.
  }
  window.dispatchEvent(new CustomEvent(roundChanged, { detail: userId }));
}

export function readSrsRound(userId: string): SrsRoundSummary | null {
  const current = roundsInMemory.get(userId);
  if (current) return current;
  try {
    return JSON.parse(localStorage.getItem(storageKey(userId)) ?? 'null');
  } catch {
    return null;
  }
}

export function useSrsRound(userId?: string) {
  const [round, setRound] = useState(() => userId ? readSrsRound(userId) : null);
  useEffect(() => {
    const refresh = () => setRound(userId ? readSrsRound(userId) : null);
    refresh();
    const handleRoundChanged = (event: Event) => {
      if ((event as CustomEvent<string>).detail === userId) refresh();
    };
    window.addEventListener(roundChanged, handleRoundChanged);
    return () => window.removeEventListener(roundChanged, handleRoundChanged);
  }, [userId]);
  return round;
}

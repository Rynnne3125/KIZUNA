import { useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import {
  SRS_UPDATED_EVENT,
  SaveSrsCardPayload,
  SavedSrsCard,
  formatSrsError,
  savedCardsService
} from '../services/savedCardsService';

/**
 * Shared reactive hook keeping saved / unlearned SRS cards synchronized across
 * Vocab, Grammar, Kanji, Smart Practice Corner, and HomePage.
 */
export function useSavedCards(explicitUserId?: string) {
  const userId = explicitUserId ?? authService.getCurrentUser()?.id;
  const [cards, setCards] = useState<SavedSrsCard[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const reload = useCallback(async () => {
    if (!userId) {
      setCards([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await savedCardsService.getAllCards();
      setCards(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(formatSrsError(err));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!userId) return;
    const handleUpdated = () => {
      void reload();
    };
    window.addEventListener(SRS_UPDATED_EVENT, handleUpdated);
    return () => {
      window.removeEventListener(SRS_UPDATED_EVENT, handleUpdated);
    };
  }, [userId, reload]);

  const savedMap = useMemo(() => {
    const map = new Map<string, SavedSrsCard>();
    for (const card of cards) {
      if (card.itemId) map.set(card.itemId, card);
    }
    return map;
  }, [cards]);

  const isSaved = useCallback((itemId?: string) => {
    if (!itemId) return false;
    return cards.some(c => c.itemId === itemId);
  }, [cards]);

  const runWithBusy = useCallback(async (itemId: string, fn: () => Promise<void>) => {
    setBusyIds(prev => {
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(formatSrsError(err, 'cập nhật thẻ ôn tập'));
    } finally {
      setBusyIds(prev => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  }, []);

  const saveCard = useCallback(async (payload: SaveSrsCardPayload) => {
    if (!userId || !payload.itemId) return false;
    let ok = false;
    await runWithBusy(payload.itemId, async () => {
      await savedCardsService.saveCard(payload);
      ok = true;
    });
    return ok;
  }, [userId, runWithBusy]);

  const removeCard = useCallback(async (itemId: string) => {
    if (!userId || !itemId) return false;
    let ok = false;
    await runWithBusy(itemId, async () => {
      await savedCardsService.removeCard(itemId);
      ok = true;
    });
    return ok;
  }, [userId, runWithBusy]);

  const toggleSave = useCallback(async (payload: SaveSrsCardPayload) => {
    if (!userId || !payload.itemId) return false;
    if (isSaved(payload.itemId)) {
      return removeCard(payload.itemId);
    }
    return saveCard(payload);
  }, [userId, isSaved, removeCard, saveCard]);

  return {
    cards,
    savedMap,
    loading,
    error,
    busyIds,
    reload,
    isSaved,
    saveCard,
    removeCard,
    toggleSave
  };
}

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Volume2 } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { authService } from '../../services/authService';
import { progressService } from '../../services/progressService';
import { practiceSessionService } from '../../services/practiceSessionService';
import { VocabularyItem } from '../../types/kizuna';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';
import { VocabWritingBoard } from './VocabWritingBoard';
import { extractWritableChars } from './vocabWritingHelpers';

interface VocabWritingViewProps {
  unitVocabList: VocabularyItem[];
  bookId?: string;
  unitId?: string;
  unitTitle?: string;
  jlptLevel?: string;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: VocabularyItem) => void;
  onSpeakJapanese: (text: string) => void;
}

export const VocabWritingView: React.FC<VocabWritingViewProps> = ({
  unitVocabList,
  bookId,
  unitId,
  unitTitle,
  jlptLevel,
  savedMap,
  busyIds,
  onToggleSave,
  onSpeakJapanese
}) => {
  const { isDark } = useTheme();
  const [wordIdx, setWordIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [completedMap, setCompletedMap] = useState<Record<string, Set<number>>>({});

  const safeWordIdx = Math.min(wordIdx, Math.max(0, unitVocabList.length - 1));
  const currentWord = unitVocabList[safeWordIdx];

  const chars = useMemo(() => {
    if (!currentWord) return [];
    const primary = extractWritableChars(currentWord.term);
    return primary.length > 0 ? primary : extractWritableChars(currentWord.reading);
  }, [currentWord]);

  useEffect(() => {
    setCharIdx(0);
  }, [safeWordIdx, unitVocabList]);

  if (!currentWord || chars.length === 0) {
    return (
      <div style={{ padding: 48, textAlign: 'center', background: '#fff', borderRadius: 14, border: '1px solid #ebe7df', color: '#78716c', fontSize: 14 }}>
        Chưa có ký tự tiếng Nhật phù hợp để luyện viết trong bài này.
      </div>
    );
  }

  const safeCharIdx = Math.min(charIdx, chars.length - 1);
  const activeChar = chars[safeCharIdx];
  const wordDoneSet = completedMap[currentWord.id] || new Set<number>();

  const handleCharCompleted = () => {
    const nextSet = new Set(completedMap[currentWord.id] || []);
    const wasAllDone = nextSet.size >= chars.length;
    nextSet.add(safeCharIdx);
    setCompletedMap(prev => ({ ...prev, [currentWord.id]: nextSet }));

    if (!wasAllDone && nextSet.size >= chars.length) {
      const userId = authService.getCurrentUser()?.id;
      if (userId && bookId && unitId) {
        void progressService.saveVocabExerciseProgress(
          userId,
          bookId,
          unitId,
          unitVocabList.length,
          [currentWord.id],
          'writing'
        );
      }
      void practiceSessionService.recordSession({
        skill: 'VOCAB_WRITING',
        level: jlptLevel,
        refId: unitId || currentWord.id,
        title: `Luyện viết từ: ${currentWord.term} (${unitTitle || 'Từ vựng'})`,
        scorePercent: 100,
        totalItems: chars.length,
        correctItems: chars.length,
        coachMode: 'KANJIVG_DTW'
      });
    }
  };

  const allCharsDone = chars.length > 0 && wordDoneSet.size >= chars.length;

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Progress & word navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 13, color: '#78716c' }}>
        <span style={{ fontWeight: 700, color: '#1c2536' }}>
          Từ {safeWordIdx + 1} / {unitVocabList.length} • Ký tự {safeCharIdx + 1} / {chars.length}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            disabled={safeWordIdx <= 0}
            onClick={() => setWordIdx(prev => Math.max(0, prev - 1))}
            style={{
              padding: '5px 12px',
              borderRadius: 8,
              border: '1px solid #d6d3d1',
              background: '#ffffff',
              color: safeWordIdx <= 0 ? '#a8a29e' : '#1c2536',
              fontSize: 12,
              fontWeight: 700,
              cursor: safeWordIdx <= 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <ChevronLeft size={14} /> Từ trước
          </button>
          <button
            type="button"
            disabled={safeWordIdx + 1 >= unitVocabList.length}
            onClick={() => setWordIdx(prev => Math.min(unitVocabList.length - 1, prev + 1))}
            style={{
              padding: '5px 12px',
              borderRadius: 8,
              border: 'none',
              background: safeWordIdx + 1 >= unitVocabList.length ? '#cbd5e1' : '#b45309',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 700,
              cursor: safeWordIdx + 1 >= unitVocabList.length ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            Từ tiếp <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Main writing card */}
      <div style={{
        background: '#ffffff',
        borderRadius: 18,
        border: '1.5px solid #e7dfd5',
        padding: '22px 22px 24px 22px',
        boxShadow: '0 8px 24px rgba(44, 30, 20, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: 18
      }}>
        {/* Word summary header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
              <span style={{
                fontSize: 11,
                fontWeight: 900,
                color: isDark ? '#fcd34d' : '#b45309',
                background: isDark ? 'rgba(180, 83, 9, 0.25)' : '#fef3c7',
                border: isDark ? '1px solid rgba(251, 191, 36, 0.4)' : '1px solid #fde68a',
                padding: '2px 8px',
                borderRadius: 4,
                fontFamily: 'serif'
              }}>
                6 · 書取り (LUYỆN VIẾT)
              </span>
              {allCharsDone && (
                <span style={{ fontSize: 11, fontWeight: 800, color: '#047857', background: '#ecfdf5', padding: '2px 8px', borderRadius: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <CheckCircle2 size={12} /> Hoàn thành cả từ!
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 30, fontWeight: 900, color: '#1c2536', fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif" }}>
                {currentWord.term}
              </span>
              <span style={{ fontSize: 16, fontWeight: 700, color: '#0f766e' }}>
                {currentWord.reading}
              </span>
              {currentWord.sinoVietnamese && (
                <span style={{ fontSize: 12, fontWeight: 700, color: '#78716c' }}>
                  〔 {currentWord.sinoVietnamese} 〕
                </span>
              )}
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#9c2a2a', marginTop: 2 }}>
              {currentWord.vietnameseMeaning}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <SaveToSrsButton
              saved={savedMap.has(currentWord.id)}
              isUnlearned={savedMap.get(currentWord.id) ? isCardFailed(savedMap.get(currentWord.id)!) : false}
              busy={busyIds.has(currentWord.id)}
              onClick={() => onToggleSave(currentWord)}
            />
            <button
              type="button"
              onClick={() => onSpeakJapanese(currentWord.term || currentWord.reading)}
              style={{
                background: '#faf8f5',
                border: '1px solid #d6d3d1',
                borderRadius: 20,
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: 700,
                color: '#44403c',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Volume2 size={13} />
              <span>Nghe từ</span>
            </button>
          </div>
        </div>

        {/* Character selector strip */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#78716c', marginRight: 4 }}>Chọn ký tự để viết:</span>
          {chars.map((ch, idx) => {
            const active = idx === safeCharIdx;
            const done = wordDoneSet.has(idx);
            return (
              <button
                key={`${ch}-${idx}`}
                type="button"
                onClick={() => setCharIdx(idx)}
                style={{
                  position: 'relative',
                  width: 48,
                  height: 48,
                  borderRadius: 10,
                  border: active ? '2px solid #b45309' : done ? '2px solid #10b981' : (isDark ? '1px solid #475569' : '1px solid #d6d3d1'),
                  background: active ? (isDark ? 'rgba(180, 83, 9, 0.28)' : '#fef3c7') : done ? (isDark ? 'rgba(5, 150, 105, 0.2)' : '#ecfdf5') : (isDark ? '#0f172a' : '#ffffff'),
                  color: active ? (isDark ? '#fcd34d' : '#92400e') : done ? (isDark ? '#6ee7b7' : '#047857') : (isDark ? '#e2e8f0' : '#1c2536'),
                  fontSize: 22,
                  fontWeight: 700,
                  fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
                  cursor: 'pointer'
                }}
              >
                {ch}
                {done && (
                  <span style={{ position: 'absolute', top: -5, right: -5, background: '#10b981', color: '#fff', borderRadius: '50%', width: 16, height: 16, fontSize: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Side-by-side Detailed Observation Model + Writing Canvas */}
        <VocabWritingBoard char={activeChar} onCharCompleted={handleCharCompleted} />

        {/* Quick next character / next word footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          {safeCharIdx + 1 < chars.length ? (
            <button
              type="button"
              onClick={() => setCharIdx(prev => prev + 1)}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: 'none',
                background: '#1c2536',
                color: '#ffffff',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <span>Ký tự tiếp ({chars[safeCharIdx + 1]})</span>
              <ChevronRight size={14} />
            </button>
          ) : (
            safeWordIdx + 1 < unitVocabList.length && (
              <button
                type="button"
                onClick={() => setWordIdx(prev => prev + 1)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <span>Sang từ tiếp theo ({unitVocabList[safeWordIdx + 1].term})</span>
                <ChevronRight size={14} />
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Lightbulb, Volume2 } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { authService } from '../../services/authService';
import { progressService } from '../../services/progressService';
import { practiceSessionService } from '../../services/practiceSessionService';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';
import type { KanjiItem } from '../../types/kizuna';
import { VocabWritingBoard } from '../vocab/VocabWritingBoard';
import { JlptLevelKey } from './kanjiConstants';

interface KanjiWritingViewProps {
  studyScope: 'page' | 'all';
  selectedLevel: JlptLevelKey;
  activePage: number;
  currentPageCount: number;
  filteredCount: number;
  activeStudyPool: KanjiItem[];
  initialKanjiId?: string | null;
  onChangeScope: (scope: 'page' | 'all') => void;
  onSpeak: (text: string) => void;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: KanjiItem) => void;
}

export const KanjiWritingView: React.FC<KanjiWritingViewProps> = ({
  studyScope,
  selectedLevel,
  activePage,
  currentPageCount,
  filteredCount,
  activeStudyPool,
  initialKanjiId,
  onChangeScope,
  onSpeak,
  savedMap,
  busyIds,
  onToggleSave
}) => {
  const { isDark } = useTheme();
  const [index, setIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!initialKanjiId) {
      setIndex(0);
      return;
    }
    const found = activeStudyPool.findIndex(k => k.id === initialKanjiId);
    setIndex(found >= 0 ? found : 0);
  }, [initialKanjiId, studyScope, selectedLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  const safeIdx = Math.min(index, Math.max(0, activeStudyPool.length - 1));
  const current = activeStudyPool[safeIdx];

  if (!current) {
    return (
      <div style={{
        padding: 48,
        textAlign: 'center',
        borderRadius: 14,
        border: isDark ? '1px solid #334155' : '1px solid #ebe7df',
        background: isDark ? '#0f172a' : '#ffffff',
        color: isDark ? '#94a3b8' : '#78716c',
        fontSize: 14
      }}>
        Chưa có chữ Hán nào trong phạm vi này để luyện viết.
      </div>
    );
  }

  const isDone = completedIds.has(current.id);
  const savedCard = savedMap.get(current.id);
  const doneCount = activeStudyPool.filter(item => completedIds.has(item.id)).length;

  const handleKanjiCompleted = () => {
    const nextDone = new Set(completedIds);
    nextDone.add(current.id);
    setCompletedIds(nextDone);

    const userId = authService.getCurrentUser()?.id;
    if (userId) {
      const doneInPool = activeStudyPool.filter(k => nextDone.has(k.id)).map(k => k.id);
      const isFull = activeStudyPool.length > 0 && doneInPool.length >= activeStudyPool.length;
      const exerciseKey = `kanji_writing_${selectedLevel}_${studyScope === 'page' ? `p${activePage}` : 'all'}`;
      void progressService.saveKanjiProgress(userId, [current.id], exerciseKey, isFull);
      void practiceSessionService.recordSession({
        skill: 'KANJI_WRITING',
        level: selectedLevel,
        refId: current.id,
        title: `Luyện viết Kanji: ${current.kanji} (${current.sinoVietnamese})`,
        scorePercent: 100,
        totalItems: 1,
        correctItems: 1,
        coachMode: 'KANJIVG_DTW'
      });
    }
  };

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Scope & progress bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'inline-flex', background: isDark ? '#1e293b' : '#f1ede6', borderRadius: 16, padding: 2, border: isDark ? '1px solid #334155' : '1px solid #e2ddd5' }}>
          <button
            type="button"
            onClick={() => onChangeScope('page')}
            style={{
              padding: '4px 12px',
              fontSize: 12,
              fontWeight: 700,
              borderRadius: 14,
              border: 'none',
              cursor: 'pointer',
              background: studyScope === 'page' ? (isDark ? '#0f172a' : '#ffffff') : 'transparent',
              color: studyScope === 'page' ? (isDark ? '#e2e8f0' : '#1c2536') : (isDark ? '#94a3b8' : '#78716c')
            }}
          >
            Trang này ({currentPageCount} chữ)
          </button>
          <button
            type="button"
            onClick={() => onChangeScope('all')}
            style={{
              padding: '4px 12px',
              fontSize: 12,
              fontWeight: 700,
              borderRadius: 14,
              border: 'none',
              cursor: 'pointer',
              background: studyScope === 'all' ? (isDark ? '#0f172a' : '#ffffff') : 'transparent',
              color: studyScope === 'all' ? (isDark ? '#e2e8f0' : '#1c2536') : (isDark ? '#94a3b8' : '#78716c')
            }}
          >
            Toàn bộ {selectedLevel} ({filteredCount} chữ)
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, fontWeight: 700, color: isDark ? '#cbd5e1' : '#57534e' }}>
          <span>Chữ {safeIdx + 1} / {activeStudyPool.length}</span>
          <span style={{
            padding: '2px 10px',
            borderRadius: 12,
            background: isDark ? 'rgba(5, 150, 105, 0.2)' : '#ecfdf5',
            color: isDark ? '#6ee7b7' : '#047857',
            border: '1px solid rgba(16, 185, 129, 0.35)'
          }}>
            Hoàn thành: {doneCount}/{activeStudyPool.length}
          </span>
        </div>
      </div>

      {/* Main studio card */}
      <div style={{
        background: isDark ? '#0f172a' : '#ffffff',
        borderRadius: 18,
        border: isDark ? '1.5px solid #334155' : '1.5px solid #e7dfd5',
        padding: '22px 22px 24px 22px',
        boxShadow: isDark ? '0 10px 26px rgba(0,0,0,0.35)' : '0 8px 24px rgba(44, 30, 20, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: 18
      }}>
        {/* Header summary */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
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
                3 · 書取り (LUYỆN VIẾT KANJI)
              </span>
              {isDone && (
                <span style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: isDark ? '#6ee7b7' : '#047857',
                  background: isDark ? 'rgba(5, 150, 105, 0.2)' : '#ecfdf5',
                  padding: '2px 8px',
                  borderRadius: 12,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4
                }}>
                  <CheckCircle2 size={12} /> Đã viết xong chữ này
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 34, fontWeight: 900, color: isDark ? '#e2e8f0' : '#1c2536', fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif" }}>
                {current.kanji}
              </span>
              <span style={{ fontSize: 18, fontWeight: 900, color: isDark ? '#fca5a5' : '#c53d32' }}>
                {current.sinoVietnamese}
              </span>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: isDark ? '#6ee7b7' : '#0f766e' }}>
                {current.vietnameseMeaning || current.meaning_vi}
              </span>
            </div>
            <div style={{ fontSize: 12, color: isDark ? '#94a3b8' : '#78716c', marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <span>Số nét: <b>{current.strokeCount}</b></span>
              <span>Âm On: <b>{current.onyomi || '—'}</b></span>
              <span>Âm Kun: <b>{current.kunyomi || '—'}</b></span>
              {current.radicals && <span>Bộ thủ: <b>{current.radicals}</b></span>}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <SaveToSrsButton
              saved={Boolean(savedCard)}
              isUnlearned={savedCard ? isCardFailed(savedCard) : false}
              busy={busyIds.has(current.id)}
              onClick={() => onToggleSave(current)}
            />
            <button
              type="button"
              onClick={() => onSpeak(current.kunyomi || current.onyomi || current.kanji)}
              style={{
                background: isDark ? '#1e293b' : '#faf8f5',
                border: isDark ? '1px solid #475569' : '1px solid #d6d3d1',
                borderRadius: 20,
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: 700,
                color: isDark ? '#e2e8f0' : '#44403c',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Volume2 size={13} />
              <span>Nghe âm</span>
            </button>
          </div>
        </div>

        {/* Side-by-side Detailed Observation Model + Writing Canvas */}
        <VocabWritingBoard char={current.kanji} onCharCompleted={handleKanjiCompleted} />

        {/* Compact mnemonic hint */}
        {current.mnemonicStory && (
          <div style={{
            padding: '10px 14px',
            borderRadius: 10,
            border: isDark ? '1px solid rgba(251, 191, 36, 0.35)' : '1px solid #fed7aa',
            background: isDark ? 'rgba(180, 83, 9, 0.14)' : '#fffbeb',
            color: isDark ? '#fde68a' : '#78350f',
            fontSize: 12.5,
            lineHeight: 1.55,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8
          }}>
            <Lightbulb size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span><b>Mẹo nhớ:</b> {current.mnemonicStory}</span>
          </div>
        )}

        {/* Quick navigation strip */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 4, borderTop: isDark ? '1px solid #1e293b' : '1px solid #f1ede6' }}>
          <button
            type="button"
            disabled={safeIdx <= 0}
            onClick={() => setIndex(prev => Math.max(0, prev - 1))}
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              border: isDark ? '1px solid #475569' : '1px solid #d6d3d1',
              background: isDark ? '#1e293b' : '#ffffff',
              color: safeIdx <= 0 ? '#64748b' : (isDark ? '#e2e8f0' : '#1c2536'),
              fontSize: 12.5,
              fontWeight: 700,
              cursor: safeIdx <= 0 ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <ChevronLeft size={14} /> Chữ trước
          </button>

          <button
            type="button"
            disabled={safeIdx + 1 >= activeStudyPool.length}
            onClick={() => setIndex(prev => Math.min(activeStudyPool.length - 1, prev + 1))}
            style={{
              padding: '7px 16px',
              borderRadius: 8,
              border: 'none',
              background: safeIdx + 1 >= activeStudyPool.length ? '#64748b' : '#059669',
              color: '#ffffff',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: safeIdx + 1 >= activeStudyPool.length ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <span>{safeIdx + 1 < activeStudyPool.length ? `Chữ tiếp (${activeStudyPool[safeIdx + 1].kanji})` : 'Đã tới chữ cuối'}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        {/* Scrollable quick kanji picker strip */}
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
          {activeStudyPool.slice(0, 80).map((item, idx) => {
            const active = idx === safeIdx;
            const done = completedIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(idx)}
                title={`${item.kanji} · ${item.sinoVietnamese}`}
                style={{
                  position: 'relative',
                  minWidth: 42,
                  height: 42,
                  borderRadius: 9,
                  border: active ? '2px solid #b45309' : done ? '1.5px solid #10b981' : (isDark ? '1px solid #334155' : '1px solid #e2ddd5'),
                  background: active ? (isDark ? 'rgba(180, 83, 9, 0.28)' : '#fef3c7') : done ? (isDark ? 'rgba(5, 150, 105, 0.18)' : '#ecfdf5') : (isDark ? '#1e293b' : '#faf8f5'),
                  color: active ? (isDark ? '#fcd34d' : '#92400e') : done ? (isDark ? '#6ee7b7' : '#047857') : (isDark ? '#e2e8f0' : '#1c2536'),
                  fontSize: 19,
                  fontWeight: 700,
                  fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                {item.kanji}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

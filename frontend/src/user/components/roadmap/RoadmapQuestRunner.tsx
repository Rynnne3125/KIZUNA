import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Milestone } from '../../types/kizuna';
import offlineSrsCards from '../../data/offlineSrsCards.json';
import { kizunaService } from '../../services/kizunaService';
import { networkService } from '../../services/networkService';
import { saveSrsRound, type SrsRoundSummary } from '../../services/srsRoundHistory';
import { soundService } from '../../services/soundService';
import { QuestMode } from './quest/questTypes';
import { buildDisplayVocabList } from './quest/questHelpers';
import { QUEST_RUNNER_STYLES } from './quest/questStyles';
import { QuestRunnerHeader, QuestSuccessBanner } from './quest/QuestRunnerHeader';
import { QuestSrsMode } from './quest/QuestSrsMode';
import { QuestQuizMode } from './quest/QuestQuizMode';
import { QuestScrambleMode } from './quest/QuestScrambleMode';
import { QuestRoleplayMode } from './quest/QuestRoleplayMode';

export interface RoadmapQuestRunnerProps {
  offlineReview?: SrsRoundSummary;
  userId?: string;
  milestone: Milestone;
  questIndex: number; // 1, 2, 3, or 4
  questData?: any;
  onBack: () => void;
  onCompleteQuest: (questIndex: number, xp: number, activePoints: number) => Promise<void>;
}

export const RoadmapQuestRunner: React.FC<RoadmapQuestRunnerProps> = ({
  offlineReview,
  userId,
  milestone,
  questIndex,
  questData,
  onBack,
  onCompleteQuest
}) => {
  const [loading, setLoading] = useState(true);
  const [vocabList, setVocabList] = useState<any[]>([]);
  const [grammarList, setGrammarList] = useState<any[]>([]);
  const [isQuestDone] = useState(false);
  const [questSaved, setQuestSaved] = useState(false);
  const autoCompletedRef = useRef(false);

  const questMode = useMemo<QuestMode>(() => {
    if (offlineReview) return 'SRS';
    const t = String(questData?.questType || '').toUpperCase();
    if (t.includes('GATEKEEPER')) return 'GATEKEEPER';
    if (t.includes('SCRAMBLE') || t.includes('GRAMMAR')) return 'SCRAMBLE';
    if (t.includes('CLOZE') || t.includes('PRACTICE') || t.includes('ROLEPLAY')) return 'ROLEPLAY';
    if (t.includes('FLASHCARD') || t.includes('SRS') || t.includes('VOCAB_KANJI')) return 'SRS';
    if (questIndex === 2) return 'GATEKEEPER';
    if (questIndex === 3) return 'SCRAMBLE';
    if (questIndex === 4) return 'ROLEPLAY';
    return 'SRS';
  }, [questData?.questType, questIndex, offlineReview]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const runnerContainerRef = useRef<HTMLDivElement>(null);

  const speakJapanese = useCallback((text: string) => {
    soundService.speakJapanese(text);
  }, []);

  const handleBack = useCallback(() => {
    soundService.stop();
    onBack();
  }, [onBack]);

  useEffect(() => {
    return () => {
      soundService.stop();
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!isFullscreen) {
      const elem = runnerContainerRef.current || document.documentElement;
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      }
      setIsFullscreen(true);
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  }, [isFullscreen]);

  useEffect(() => {
    const handleFsChange = () => {
      const isNativeFs = Boolean(document.fullscreenElement);
      if (!isNativeFs && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [isFullscreen]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      setVocabList([]);
      setGrammarList([]);
      try {
        if (questMode === 'SRS') {
          if (offlineReview || questData?.srsCards?.length || networkService.isCurrentlyOffline()) return;
          const vocabulary = await kizunaService.getVocabularyByMilestone(milestone.id);
          if (isMounted) setVocabList(vocabulary);
          return;
        }
        const [v, g] = await Promise.all([
          kizunaService.getVocabularyByMilestone(milestone.id),
          kizunaService.getGrammarByMilestone(milestone.id)
        ]);
        if (isMounted) {
          setVocabList(v);
          setGrammarList(g);
        }
      } catch (e) {
        console.warn('Error loading quest data:', e);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [milestone.id, questMode, questData?.srsCards, offlineReview]);

  const displayVocabList = useMemo(() => {
    if (offlineReview?.cardsToReview) return offlineReview.cardsToReview;
    const cards = buildDisplayVocabList(questData, vocabList);
    if (cards.length || questMode !== 'SRS') return cards;
    const bundledCards = offlineSrsCards[milestone.id as keyof typeof offlineSrsCards];
    return buildDisplayVocabList({ srsCards: bundledCards }, []);
  }, [questData, vocabList, milestone.id, questMode, offlineReview]);

  const triggerAutoSaveQuest = useCallback(async () => {
    if (offlineReview) {
      setQuestSaved(true);
      return;
    }
    if (autoCompletedRef.current) return;
    autoCompletedRef.current = true;
    const defaultXp =
      questMode === 'SRS' ? 30 : questMode === 'GATEKEEPER' ? 35 : questMode === 'SCRAMBLE' ? 40 : 50;
    const defaultAp =
      questMode === 'SRS' ? 15 : questMode === 'GATEKEEPER' ? 20 : questMode === 'SCRAMBLE' ? 25 : 30;
    const xp = Number(questData?.xpReward ?? defaultXp);
    const ap = Number(questData?.activePointsReward ?? defaultAp);
    try {
      await onCompleteQuest(questIndex, xp, ap);
      setQuestSaved(true);
    } catch {
      autoCompletedRef.current = false;
    }
  }, [questMode, questData?.xpReward, questData?.activePointsReward, onCompleteQuest, questIndex, offlineReview]);

  if (loading) {
    return (
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 16,
          padding: 48,
          textAlign: 'center',
          border: '1px solid #e2e8f0'
        }}
      >
        <Sparkles size={32} style={{ color: '#c53d32', margin: '0 auto 12px', display: 'block' }} />
        <p style={{ color: '#64748b', fontWeight: 600 }}>Đang tải bài học...</p>
      </div>
    );
  }

  return (
    <div
      ref={runnerContainerRef}
      className="roadmap-quest-runner-root transition-colors"
      style={{
        animation: 'fadeIn 0.25s ease-out',
        ...(isFullscreen
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: 99999,
              backgroundColor: 'var(--bg-main, #fcfbf9)',
              overflowY: 'auto',
              padding: '20px 24px'
            }
          : {})
      }}
    >
      <style>{QUEST_RUNNER_STYLES}</style>

      <QuestRunnerHeader
        questIndex={questIndex}
        questMode={questMode}
        questTitle={offlineReview ? 'Ôn thẻ chưa thuộc' : questData?.title}
        backLabel={offlineReview ? 'Quay lại danh sách Chặng' : undefined}
        isFullscreen={isFullscreen}
        onBack={handleBack}
        onToggleFullscreen={toggleFullscreen}
      />

      {isQuestDone ? (
        <QuestSuccessBanner questIndex={questIndex} onBack={handleBack} />
      ) : (
        <>
          {questMode === 'SRS' && (
            <QuestSrsMode
              reviewOnly={Boolean(offlineReview)}
              onRoundFinished={masteredIds => {
                if (!userId || !displayVocabList.length) return;
                const cardsToReview = displayVocabList.filter(card => !masteredIds.has(card.id));
                const total = offlineReview?.total ?? displayVocabList.length;
                saveSrsRound(userId, { lessonTitle: milestone.title, milestoneId: milestone.id,
                  mastered: total - cardsToReview.length, total, cardsToReview });
              }}
              displayVocabList={displayVocabList}
              questSaved={questSaved}
              onAutoSaveQuest={triggerAutoSaveQuest}
              onToggleFullscreen={toggleFullscreen}
              onSpeakJapanese={speakJapanese}
              onBack={handleBack}
            />
          )}

          {questMode === 'GATEKEEPER' && (
            <QuestQuizMode
              milestone={milestone}
              questData={questData}
              displayVocabList={displayVocabList}
              vocabList={vocabList}
              questSaved={questSaved}
              onAutoSaveQuest={triggerAutoSaveQuest}
              onSpeakJapanese={speakJapanese}
              onBack={handleBack}
            />
          )}

          {questMode === 'SCRAMBLE' && (
            <QuestScrambleMode
              questData={questData}
              grammarList={grammarList}
              displayVocabList={displayVocabList}
              questSaved={questSaved}
              onAutoSaveQuest={triggerAutoSaveQuest}
              onBack={handleBack}
            />
          )}

          {questMode === 'ROLEPLAY' && (
            <QuestRoleplayMode
              milestone={milestone}
              questData={questData}
              displayVocabList={displayVocabList}
              vocabList={vocabList}
              grammarList={grammarList}
              onAutoSaveQuest={triggerAutoSaveQuest}
              onSpeakJapanese={speakJapanese}
              onBack={handleBack}
            />
          )}
        </>
      )}
    </div>
  );
};

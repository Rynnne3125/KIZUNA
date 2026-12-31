import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Headphones, MessageCircle } from 'lucide-react';
import type { Milestone } from '../../../types/kizuna';
import { aiSenseiService, type SampleDialogueLine } from '../../../services/aiSenseiService';
import { fetchPublicSystemStatus } from '../../../services/systemStatusService';
import { DEFAULT_ROLEPLAY_DIALOGUES } from './questHelpers';
import type { RoleplayDialogue, SrsCardItem } from './questTypes';
import { SampleDialogueStage } from './SampleDialogueStage';
import { LiveConversationStage } from './LiveConversationStage';

interface QuestRoleplayModeProps {
  milestone: Milestone;
  questData?: any;
  displayVocabList: SrsCardItem[];
  vocabList: any[];
  grammarList: any[];
  onAutoSaveQuest: () => Promise<void>;
  onSpeakJapanese: (text: string) => void;
  onBack: () => void;
}

export const QuestRoleplayMode: React.FC<QuestRoleplayModeProps> = ({
  milestone,
  questData,
  displayVocabList,
  vocabList,
  grammarList,
  onAutoSaveQuest,
  onBack
}) => {
  const dialogues: RoleplayDialogue[] = useMemo(() => {
    if (Array.isArray(questData?.roleplayDialogues) && questData.roleplayDialogues.length > 0) {
      return questData.roleplayDialogues;
    }
    if (Array.isArray(milestone.roleplayDialogues) && milestone.roleplayDialogues.length > 0) {
      return milestone.roleplayDialogues;
    }
    return DEFAULT_ROLEPLAY_DIALOGUES;
  }, [questData?.roleplayDialogues, milestone.roleplayDialogues]);

  const [dialogueIndex, setDialogueIndex] = useState(0);
  const [step, setStep] = useState<'SAMPLE' | 'PRACTICE'>('SAMPLE');
  const [passedIndices, setPassedIndices] = useState<Set<number>>(new Set());
  const [aiSenseiEnabled, setAiSenseiEnabled] = useState(true);

  const [loadingSample, setLoadingSample] = useState(true);
  const [sampleSummaryVi, setSampleSummaryVi] = useState('');
  const [sampleLines, setSampleLines] = useState<SampleDialogueLine[]>([]);

  const currentDialogue = dialogues[dialogueIndex] || dialogues[0];

  const whitelistVocab = useMemo(
    () =>
      (displayVocabList.length > 0 ? displayVocabList : vocabList)
        .map(v => v.term || v.kanji || v.reading)
        .filter((t): t is string => Boolean(t))
        .slice(0, 35),
    [displayVocabList, vocabList]
  );

  const whitelistGrammar = useMemo(
    () =>
      grammarList
        .map(g => g.pattern || g.title)
        .filter((p): p is string => Boolean(p))
        .slice(0, 12),
    [grammarList]
  );

  useEffect(() => {
    let active = true;
    const syncFlag = () => {
      fetchPublicSystemStatus()
        .then(status => {
          if (active) setAiSenseiEnabled(status.aiSenseiEnabled);
        })
        .catch(() => {});
    };
    syncFlag();
    window.addEventListener('kizuna_system_settings_updated', syncFlag);
    return () => {
      active = false;
      window.removeEventListener('kizuna_system_settings_updated', syncFlag);
    };
  }, []);

  useEffect(() => {
    if (!currentDialogue) return;
    let cancelled = false;
    setLoadingSample(true);
    aiSenseiService
      .getSampleDialogue({
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
        scenarioTitle: currentDialogue.title,
        scenarioContext: currentDialogue.learnerPrompt,
        partnerOpeningJp: currentDialogue.partnerSpeechJp,
        partnerOpeningVi: currentDialogue.partnerSpeechVi,
        sampleAnswer: currentDialogue.sampleAnswer,
        jlptLevel: milestone.jlptLevel || 'N5',
        vocabulary: whitelistVocab,
        grammar: whitelistGrammar,
        requiredKeywords: currentDialogue.requiredKeywords || []
      })
      .then(data => {
        if (!cancelled) {
          setSampleSummaryVi(data.scenarioSummaryVi);
          setSampleLines(data.lines);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSample(false);
      });
    return () => {
      cancelled = true;
    };
  }, [milestone.id, milestone.title, milestone.jlptLevel, currentDialogue?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCompleteScenario = async () => {
    const next = new Set(passedIndices).add(dialogueIndex);
    setPassedIndices(next);
    await onAutoSaveQuest();
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-5">
      {/* Studio header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-emerald-600" />
            <span>Hội thoại thực tế theo tình huống</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {currentDialogue?.title} • Đã hoàn thành {passedIndices.size}/{dialogues.length} tình huống
          </p>
        </div>

        {/* Scenario switcher pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {dialogues.map((d, idx) => {
            const active = idx === dialogueIndex;
            const done = passedIndices.has(idx);
            return (
              <button
                key={d.id || idx}
                type="button"
                onClick={() => {
                  setDialogueIndex(idx);
                  setStep('SAMPLE');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : done
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {done && <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Tình huống {idx + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clean 2-step stepper */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setStep('SAMPLE')}
          className={`py-2 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            step === 'SAMPLE'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>1. Nghe hội thoại mẫu</span>
        </button>
        <button
          type="button"
          onClick={() => setStep('PRACTICE')}
          className={`py-2 px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            step === 'PRACTICE'
              ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>2. Hội thoại 1-1</span>
        </button>
      </div>

      {!aiSenseiEnabled && (
        <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs font-semibold">
          Phần trò chuyện trực tiếp hiện đang tạm nghỉ bảo trì. Bạn vẫn có thể nghe kỹ hội thoại mẫu ở bước 1.
        </div>
      )}

      {step === 'SAMPLE' ? (
        <SampleDialogueStage
          loading={loadingSample}
          summaryVi={sampleSummaryVi}
          lines={sampleLines}
          vocabHighlights={whitelistVocab}
          grammarHighlights={whitelistGrammar}
          onProceedToPractice={() => setStep('PRACTICE')}
        />
      ) : (
        <LiveConversationStage
          milestone={milestone}
          dialogue={currentDialogue}
          sampleLines={sampleLines}
          whitelistVocab={whitelistVocab}
          whitelistGrammar={whitelistGrammar}
          aiSenseiEnabled={aiSenseiEnabled}
          onCompleteSession={handleCompleteScenario}
          onHasNextScenario={dialogueIndex < dialogues.length - 1}
          onNextScenario={() => {
            setDialogueIndex(prev => prev + 1);
            setStep('SAMPLE');
          }}
          onBackToSample={() => setStep('SAMPLE')}
        />
      )}

      {passedIndices.size >= dialogues.length && (
        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            Hoàn thành & quay lại lộ trình →
          </button>
        </div>
      )}
    </div>
  );
};

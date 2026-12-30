import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Lightbulb, MessageCircle, RotateCcw, Send, Target, Volume2 } from 'lucide-react';
import { Milestone } from '../../../types/kizuna';
import { aiSenseiService, AiSenseiEvaluationResult } from '../../../services/aiSenseiService';
import { fetchPublicSystemStatus } from '../../../services/systemStatusService';
import { DEFAULT_ROLEPLAY_DIALOGUES } from './questHelpers';
import { RoleplayDialogue, SrsCardItem } from './questTypes';
import { QuestRoleplaySenseiResult } from './QuestRoleplaySenseiResult';
import { MultiTurnRoleplayPanel } from './MultiTurnRoleplayPanel';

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
  onSpeakJapanese,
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
  const [practiceMode, setPracticeMode] = useState<'CLASSIC' | 'MULTITURN'>('CLASSIC');
  const [learnerInput, setLearnerInput] = useState('');
  const [dialoguePassed, setDialoguePassed] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [showPartnerVi, setShowPartnerVi] = useState(false);
  const [passedDialogueIndices, setPassedDialogueIndices] = useState<Set<number>>(new Set());
  const [roleplayFinished, setRoleplayFinished] = useState(false);
  const [pasteWarning, setPasteWarning] = useState<string | null>(null);

  const [evaluatingSensei, setEvaluatingSensei] = useState(false);
  const [senseiResult, setSenseiResult] = useState<AiSenseiEvaluationResult | null>(null);
  const [senseiDisabledNotice, setSenseiDisabledNotice] = useState<string | null>(null);
  const [aiSenseiEnabled, setAiSenseiEnabled] = useState(true);
  const [showAppealForm, setShowAppealForm] = useState(false);
  const [appealReason, setAppealReason] = useState('');
  const [submittingAppeal, setSubmittingAppeal] = useState(false);
  const [appealSubmittedId, setAppealSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const syncSenseiFlag = () => {
      fetchPublicSystemStatus()
        .then(status => {
          if (active) {
            setAiSenseiEnabled(status.aiSenseiEnabled);
            if (status.aiSenseiEnabled) {
              setSenseiDisabledNotice(null);
            }
          }
        })
        .catch(() => {});
    };
    syncSenseiFlag();
    window.addEventListener('kizuna_system_settings_updated', syncSenseiFlag);
    return () => {
      active = false;
      window.removeEventListener('kizuna_system_settings_updated', syncSenseiFlag);
    };
  }, []);

  const completedDialoguesCount = passedDialogueIndices.size;
  const currentDialogue = dialogues[dialogueIndex];

  const handleEvaluateDialogue = async () => {
    if (!learnerInput.trim() || !currentDialogue || evaluatingSensei) return;
    if (!aiSenseiEnabled) {
      setSenseiDisabledNotice('Tính năng chấm viết câu AI Sensei Quest 4 hiện đang tạm tắt bởi Quản trị viên.');
      return;
    }
    const input = learnerInput.trim();
    setPasteWarning(null);
    setSenseiDisabledNotice(null);
    setEvaluatingSensei(true);
    setSenseiResult(null);
    setShowAppealForm(false);
    setAppealSubmittedId(null);

    try {
      const whitelistVocab = (displayVocabList.length > 0 ? displayVocabList : vocabList)
        .map(v => v.term || v.kanji || v.reading)
        .filter((t): t is string => Boolean(t))
        .slice(0, 40);
      const whitelistGram = grammarList
        .map(g => g.pattern || g.title)
        .filter((p): p is string => Boolean(p))
        .slice(0, 15);

      const result = await aiSenseiService.evaluateSentence({
        provider: 'AUTO',
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
        dialogueTitle: currentDialogue.title,
        partnerSpeechJp: currentDialogue.partnerSpeechJp,
        learnerPrompt: currentDialogue.learnerPrompt,
        sampleAnswer: currentDialogue.sampleAnswer,
        studentInput: input,
        requiredKeywords: currentDialogue.requiredKeywords || [],
        whitelistVocabulary: whitelistVocab,
        whitelistGrammar: whitelistGram
      });

      setSenseiResult(result);
      setDialoguePassed(result.passed);
      if (result.passed) {
        const nextPassed = new Set(passedDialogueIndices).add(dialogueIndex);
        setPassedDialogueIndices(nextPassed);
        if (nextPassed.size >= dialogues.length && dialogueIndex >= dialogues.length - 1) {
          void onAutoSaveQuest();
        }
      }
    } catch (err: any) {
      setSenseiDisabledNotice(err?.message || 'AI Sensei Quest 4 hiện đang tạm tắt bởi Quản trị viên.');
    } finally {
      setEvaluatingSensei(false);
    }
  };

  const resetDialogueTurnState = () => {
    setLearnerInput('');
    setDialoguePassed(false);
    setSenseiResult(null);
    setShowAppealForm(false);
    setAppealReason('');
    setAppealSubmittedId(null);
    setShowSample(false);
    setShowPartnerVi(false);
  };

  const handleRetryRoleplay = () => {
    setDialogueIndex(0);
    resetDialogueTurnState();
    setPassedDialogueIndices(new Set());
    setRoleplayFinished(false);
    setPasteWarning(null);
  };

  const handleSubmitAppeal = async () => {
    if (!senseiResult || !appealReason.trim() || submittingAppeal) return;
    setSubmittingAppeal(true);
    try {
      const res = await aiSenseiService.submitAppeal({
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
        questTitle: `Quest 4: ${currentDialogue?.title || 'Đối thoại AI Sensei'}`,
        promptText: currentDialogue?.learnerPrompt || 'Viết câu tiếng Nhật theo tình huống',
        studentInput: senseiResult.studentInput,
        aiFeedback: senseiResult.pedagogicalFeedback,
        aiScore: senseiResult.evaluatedScore,
        studentReason: appealReason.trim()
      });
      if (res.ok) {
        setAppealSubmittedId(res.id);
        setShowAppealForm(false);
        setAppealReason('');
      }
    } finally {
      setSubmittingAppeal(false);
    }
  };

  const handleNextDialogue = () => {
    resetDialogueTurnState();
    if (dialogueIndex < dialogues.length - 1) {
      setDialogueIndex(prev => prev + 1);
    }
  };

  return (
    <div
      className="roadmap-runner-card"
      style={{
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: '24px 28px',
        border: '1px solid #e2e8f0',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div>
          <h3
            className="roadmap-runner-title"
            style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <MessageCircle size={18} style={{ color: '#0284c7' }} />
            <span>Đối Thoại Tình Huống 2 Bên & Gặp Gỡ AI Sensei</span>
          </h3>
          <div className="roadmap-runner-muted" style={{ fontSize: 13, color: '#64748b' }}>
            Tình huống {dialogueIndex + 1} / {dialogues.length} • Đã đạt:{' '}
            <b style={{ color: '#16a34a' }}>
              {completedDialoguesCount}/{dialogues.length}
            </b>
          </div>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setPracticeMode('CLASSIC')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              practiceMode === 'CLASSIC'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            1 lượt cổ điển
          </button>
          <button
            type="button"
            onClick={() => setPracticeMode('MULTITURN')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              practiceMode === 'MULTITURN'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Hội thoại đa lượt (Beta)
          </button>
        </div>
      </div>

      {roleplayFinished ? (
        <div style={{ textAlign: 'center', padding: '24px 16px' }}>
          <Crown size={56} style={{ color: '#eab308', margin: '0 auto 12px', display: 'block' }} />
          <h3 style={{ fontSize: 20, fontWeight: 900, color: '#16a34a', marginBottom: 8 }}>Đạt 100% Quest 4!</h3>
          <p className="roadmap-runner-muted" style={{ color: '#475569', fontSize: 13.5, marginBottom: 20 }}>
            Đã vượt qua {completedDialoguesCount}/{dialogues.length} tình huống · Đã mở khóa cột mốc tiếp theo.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button
              onClick={handleRetryRoleplay}
              className="roadmap-btn-back"
              style={{
                padding: '11px 22px',
                backgroundColor: '#f1f5f9',
                color: '#0f172a',
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 800,
                border: '1px solid #cbd5e1',
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Luyện tập lại
            </button>
            <button
              onClick={onBack}
              style={{
                padding: '12px 28px',
                backgroundColor: '#10b981',
                color: '#ffffff',
                borderRadius: 10,
                fontSize: 15,
                fontWeight: 800,
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Tiếp tục lộ trình học tập ➔
            </button>
          </div>
        </div>
      ) : practiceMode === 'MULTITURN' && currentDialogue ? (
        <MultiTurnRoleplayPanel
          milestone={milestone}
          dialogue={currentDialogue}
          whitelistVocab={(displayVocabList.length > 0 ? displayVocabList : vocabList)
            .map(v => v.term || v.kanji || v.reading)
            .filter((t): t is string => Boolean(t))
            .slice(0, 40)}
          whitelistGrammar={grammarList
            .map(g => g.pattern || g.title)
            .filter((p): p is string => Boolean(p))
            .slice(0, 15)}
          aiSenseiEnabled={aiSenseiEnabled}
          onSpeakJapanese={onSpeakJapanese}
          onCompleteSession={async () => {
            setPassedDialogueIndices(prev => new Set(prev).add(dialogueIndex));
            await onAutoSaveQuest();
          }}
        />
      ) : (
        currentDialogue && (
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#0284c7', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Target size={15} style={{ color: '#0284c7' }} />
              <span>{currentDialogue.title}</span>
            </div>

            <div style={{ display: 'flex', gap: 14, marginBottom: 24, alignItems: 'flex-start' }}>
              <div
                className="roadmap-sensei-avatar"
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  backgroundColor: '#e0f2fe',
                  border: '2px solid #bae6fd',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 13,
                  fontWeight: 900,
                  color: '#0284c7',
                  flexShrink: 0
                }}
              >
                先生
              </div>

              <div style={{ flex: 1 }}>
                <div className="roadmap-sensei-name" style={{ fontSize: 12.5, fontWeight: 800, color: '#0369a1', marginBottom: 4 }}>
                  {currentDialogue.partnerName} ·{' '}
                  <span className="roadmap-runner-muted" style={{ color: '#64748b', fontWeight: 600 }}>
                    {currentDialogue.partnerRole}
                  </span>
                </div>

                <div
                  className="roadmap-sensei-bubble"
                  style={{
                    backgroundColor: '#f0f9ff',
                    border: '1.5px solid #bae6fd',
                    borderRadius: '0 16px 16px 16px',
                    padding: '16px 20px',
                    position: 'relative'
                  }}
                >
                  <div className="roadmap-sensei-speech" style={{ fontSize: 16, fontWeight: 800, color: '#0f172a', marginBottom: 8, lineHeight: 1.5 }}>
                    {currentDialogue.partnerSpeechJp}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <button
                      onClick={() => onSpeakJapanese(currentDialogue.partnerSpeechJp)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#0284c7',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <Volume2 size={14} /> Nghe Sensei nói
                    </button>

                    <button
                      onClick={() => setShowPartnerVi(!showPartnerVi)}
                      className="roadmap-runner-muted"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#64748b',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {showPartnerVi ? 'Ẩn nghĩa' : 'Xem nghĩa tiếng Việt'}
                    </button>
                  </div>

                  {showPartnerVi && (
                    <div
                      className="roadmap-sensei-vi"
                      style={{ marginTop: 8, fontSize: 13, color: '#0369a1', fontStyle: 'italic', borderTop: '1px solid #e0f2fe', paddingTop: 6 }}
                    >
                      {currentDialogue.partnerSpeechVi}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="roadmap-learner-box" style={{ backgroundColor: '#f8fafc', padding: '20px 22px', borderRadius: 16, border: '1.5px solid #e2e8f0', marginBottom: 20 }}>
              <div className="roadmap-learner-title" style={{ fontSize: 13, fontWeight: 800, color: '#166534', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Target size={14} style={{ color: '#166534' }} />
                <span>Nhiệm vụ của bạn:</span>
              </div>
              <div className="roadmap-learner-prompt" style={{ fontSize: 14.5, fontWeight: 700, color: '#0f172a', lineHeight: 1.5, marginBottom: 12 }}>
                {currentDialogue.learnerPrompt}
              </div>

              <div style={{ marginBottom: 14 }}>
                <textarea
                  value={learnerInput}
                  onChange={e => {
                    setLearnerInput(e.target.value);
                    if (pasteWarning) setPasteWarning(null);
                  }}
                  onPaste={e => {
                    const pasted = e.clipboardData.getData('text').trim();
                    const sampleClean = String(currentDialogue.sampleAnswer || '').trim();
                    if (pasted && sampleClean && (pasted === sampleClean || (pasted.length >= 6 && sampleClean.includes(pasted)))) {
                      e.preventDefault();
                      setPasteWarning('Hãy tự gõ câu tiếng Nhật, không dán câu mẫu.');
                    }
                  }}
                  placeholder="Nhập câu tiếng Nhật..."
                  rows={3}
                  className="roadmap-learner-textarea"
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: '1.5px solid #cbd5e1',
                    fontSize: 15,
                    fontFamily: 'inherit',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                {pasteWarning && (
                  <div style={{ marginTop: 6, fontSize: 12, fontWeight: 700, color: '#dc2626' }}>{pasteWarning}</div>
                )}
              </div>

              <div style={{ marginBottom: 14 }}>
                <button
                  onClick={() => setShowSample(!showSample)}
                  className="roadmap-runner-muted"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <Lightbulb size={13} style={{ color: '#ca8a04' }} />
                  <span>{showSample ? 'Ẩn câu mẫu' : 'Xem câu mẫu'}</span>
                </button>

                {showSample && (
                  <div
                    className="roadmap-sample-answer"
                    onCopy={e => e.preventDefault()}
                    onCut={e => e.preventDefault()}
                    onContextMenu={e => e.preventDefault()}
                    style={{
                      marginTop: 6,
                      padding: '10px 14px',
                      backgroundColor: '#ffffff',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: 13.5,
                      color: '#0f172a',
                      userSelect: 'none',
                      WebkitUserSelect: 'none'
                    }}
                  >
                    Mẫu tham khảo: <b>{currentDialogue.sampleAnswer}</b>
                  </div>
                )}
              </div>

              {senseiResult && (
                <QuestRoleplaySenseiResult
                  senseiResult={senseiResult}
                  dialoguePassed={dialoguePassed}
                  appealSubmittedId={appealSubmittedId}
                  showAppealForm={showAppealForm}
                  appealReason={appealReason}
                  submittingAppeal={submittingAppeal}
                  onSpeakJapanese={onSpeakJapanese}
                  onShowAppealForm={setShowAppealForm}
                  onChangeAppealReason={setAppealReason}
                  onSubmitAppeal={handleSubmitAppeal}
                />
              )}

              {(!aiSenseiEnabled || senseiDisabledNotice) && (
                <div
                  style={{
                    marginBottom: 14,
                    padding: '10px 14px',
                    borderRadius: 10,
                    border: '1px solid #fcd34d',
                    backgroundColor: '#fffbeb',
                    color: '#92400e',
                    fontSize: 12.5,
                    fontWeight: 700
                  }}
                >
                  {senseiDisabledNotice || 'Tính năng chấm viết câu & khiếu nại AI Sensei Quest 4 hiện đang tạm tắt bởi Quản trị viên.'}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button
                  onClick={handleEvaluateDialogue}
                  disabled={!aiSenseiEnabled || !learnerInput.trim() || evaluatingSensei}
                  className="roadmap-btn-send"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '10px 22px',
                    backgroundColor: aiSenseiEnabled && learnerInput.trim() && !evaluatingSensei ? '#0f172a' : '#94a3b8',
                    color: '#ffffff',
                    borderRadius: 8,
                    fontWeight: 800,
                    fontSize: 13.5,
                    border: 'none',
                    cursor: aiSenseiEnabled && learnerInput.trim() && !evaluatingSensei ? 'pointer' : 'not-allowed'
                  }}
                >
                  <Send size={14} />{' '}
                  {!aiSenseiEnabled
                    ? 'AI Sensei đang tạm tắt'
                    : evaluatingSensei
                    ? 'AI Sensei đang chấm...'
                    : 'Gửi AI Sensei chấm điểm'}
                </button>

                {dialoguePassed && dialogueIndex < dialogues.length - 1 && (
                  <button
                    onClick={handleNextDialogue}
                    style={{
                      padding: '10px 20px',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      borderRadius: 8,
                      fontWeight: 800,
                      fontSize: 13.5,
                      border: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    Tình huống tiếp theo ➔
                  </button>
                )}

                {dialoguePassed && dialogueIndex >= dialogues.length - 1 && (
                  <button
                    onClick={() => setRoleplayFinished(true)}
                    style={{
                      padding: '10px 20px',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      borderRadius: 8,
                      fontWeight: 800,
                      fontSize: 13.5,
                      border: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    Xem tổng kết Quest 4 ➔
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
};

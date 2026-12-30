import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, RotateCcw, Send, Sparkles, Volume2 } from 'lucide-react';
import type { Milestone } from '../../../types/kizuna';
import {
  aiSenseiService,
  type RoleplaySessionSummary,
  type RoleplayTurnMessage
} from '../../../services/aiSenseiService';
import type { RoleplayDialogue } from './questTypes';

interface MultiTurnRoleplayPanelProps {
  milestone: Milestone;
  dialogue: RoleplayDialogue;
  whitelistVocab: string[];
  whitelistGrammar: string[];
  aiSenseiEnabled: boolean;
  onSpeakJapanese: (text: string) => void;
  onCompleteSession: () => Promise<void>;
}

const MAX_TURNS = 5;

export const MultiTurnRoleplayPanel: React.FC<MultiTurnRoleplayPanelProps> = ({
  milestone,
  dialogue,
  whitelistVocab,
  whitelistGrammar,
  aiSenseiEnabled,
  onSpeakJapanese,
  onCompleteSession
}) => {
  const goals = useMemo(
    () => [
      'Chào hỏi hoặc mở đầu lịch sự',
      dialogue.requiredKeywords && dialogue.requiredKeywords.length > 0
        ? `Vận dụng từ khóa: ${dialogue.requiredKeywords.slice(0, 2).join(', ')}`
        : 'Trình bày thông tin hoặc câu hỏi chính',
      'Xác nhận / kết thúc hội thoại tự nhiên'
    ],
    [dialogue.requiredKeywords]
  );

  const [history, setHistory] = useState<Array<RoleplayTurnMessage & { vi?: string; score?: number; feedback?: string }>>([
    { role: 'SENSEI', text: dialogue.partnerSpeechJp, vi: dialogue.partnerSpeechVi }
  ]);
  const [completedGoals, setCompletedGoals] = useState<string[]>([]);
  const [priorScores, setPriorScores] = useState<number[]>([]);
  const [priorErrors, setPriorErrors] = useState<string[]>([]);
  const [turnNumber, setTurnNumber] = useState(1);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<RoleplaySessionSummary | null>(null);
  const [lastEngine, setLastEngine] = useState<string | null>(null);

  const handleReset = () => {
    setHistory([{ role: 'SENSEI', text: dialogue.partnerSpeechJp, vi: dialogue.partnerSpeechVi }]);
    setCompletedGoals([]);
    setPriorScores([]);
    setPriorErrors([]);
    setTurnNumber(1);
    setDraft('');
    setErrorMsg(null);
    setSummary(null);
    setLastEngine(null);
  };

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || sending || summary || !aiSenseiEnabled) return;
    setSending(true);
    setErrorMsg(null);

    try {
      const apiHistory: RoleplayTurnMessage[] = history.map(m => ({ role: m.role, text: m.text }));
      const res = await aiSenseiService.evaluateRoleplayTurn({
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
        scenarioTitle: dialogue.title,
        partnerName: dialogue.partnerName,
        partnerRole: dialogue.partnerRole,
        partnerOpeningJp: dialogue.partnerSpeechJp,
        partnerOpeningVi: dialogue.partnerSpeechVi,
        learnerPrompt: dialogue.learnerPrompt,
        sampleAnswer: dialogue.sampleAnswer,
        studentInput: trimmed,
        turnNumber,
        maxTurns: MAX_TURNS,
        goals,
        completedGoals,
        requiredKeywords: dialogue.requiredKeywords || [],
        whitelistVocabulary: whitelistVocab,
        whitelistGrammar,
        history: apiHistory,
        priorScores,
        priorErrors
      });

      setHistory(prev => [
        ...prev,
        { role: 'USER', text: trimmed, score: res.turnScore, feedback: res.turnFeedbackVi },
        { role: 'SENSEI', text: res.replyJp, vi: res.replyVi }
      ]);
      setCompletedGoals(res.completedGoals);
      setPriorScores(prev => [...prev, res.turnScore]);
      setPriorErrors(prev => [...prev, ...(res.particleErrors || [])]);
      setLastEngine(res.source);
      setDraft('');

      if (res.sessionCompleted && res.finalSummary) {
        setSummary(res.finalSummary);
        if (res.finalSummary.averageScore >= 6) {
          void onCompleteSession();
        }
      } else {
        setTurnNumber(prev => prev + 1);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể gửi lượt hội thoại lúc này.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Mục tiêu hội thoại ({completedGoals.length}/{goals.length}) • Lượt {Math.min(turnNumber, MAX_TURNS)}/{MAX_TURNS}
          </span>
          {lastEngine && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              {lastEngine}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {goals.map(goal => {
            const done = completedGoals.includes(goal);
            return (
              <div
                key={goal}
                className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${
                  done
                    ? 'bg-emerald-600/10 border-emerald-400 text-emerald-800 dark:text-emerald-300'
                    : 'bg-white/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {done ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" /> : <Circle className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{goal}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
        {history.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-1 border ${
                msg.role === 'USER'
                  ? 'bg-emerald-600 text-white border-emerald-600 rounded-br-sm'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 rounded-bl-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold leading-relaxed" style={{ fontFamily: 'var(--font-jp, "Noto Sans JP", sans-serif)' }}>
                  {msg.text}
                </p>
                {msg.role === 'SENSEI' && (
                  <button
                    type="button"
                    onClick={() => onSpeakJapanese(msg.text)}
                    aria-label="Nghe câu Sensei"
                    className="shrink-0 text-emerald-700 dark:text-emerald-400 hover:opacity-80 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {msg.vi && <p className="text-xs opacity-80 italic">{msg.vi}</p>}
              {typeof msg.score === 'number' && (
                <p className="text-[11px] bg-white/15 rounded-lg px-2 py-1 mt-1">
                  Điểm lượt: <b>{msg.score}/10</b>{msg.feedback ? ` · ${msg.feedback}` : ''}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {summary ? (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
              Tổng kết phiên hội thoại ({summary.totalTurns} lượt)
            </h4>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-black">
              Điểm TB: {summary.averageScore}/10
            </span>
          </div>
          <p className="text-slate-700 dark:text-slate-300">{summary.naturalnessComment}</p>
          {summary.repeatedErrors.length > 0 && (
            <div className="text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl p-2.5">
              <b>Lỗi cần lưu ý:</b> {summary.repeatedErrors.join(' • ')}
            </div>
          )}
          {summary.recommendedSrsTerms.length > 0 && (
            <div className="text-slate-600 dark:text-slate-400">
              <b>Từ vựng gợi ý ôn SRS:</b> {summary.recommendedSrsTerms.join(', ')}
            </div>
          )}
          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Luyện lại tình huống đa lượt
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {errorMsg && (
            <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {errorMsg}
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder="Nhập lượt trả lời tiếng Nhật của bạn (ví dụ: すみません、いくらですか。 / よろしくお願いします。)"
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
              style={{ fontFamily: 'var(--font-jp, "Noto Sans JP", sans-serif)' }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
            />
            <button
              type="button"
              disabled={!aiSenseiEnabled || !draft.trim() || sending}
              onClick={() => void handleSend()}
              className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Đang gửi...' : 'Gửi'}
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Enter để gửi • Shift+Enter xuống dòng</span>
            <button type="button" onClick={handleReset} className="underline cursor-pointer hover:text-slate-700">
              Đặt lại phiên
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

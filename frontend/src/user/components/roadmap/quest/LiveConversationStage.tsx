import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Lightbulb,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX
} from 'lucide-react';
import type { Milestone } from '../../../types/kizuna';
import {
  aiSenseiService,
  type RoleplaySessionSummary,
  type RoleplayTurnMessage,
  type SampleDialogueLine
} from '../../../services/aiSenseiService';
import { soundService } from '../../../services/soundService';
import { practiceSessionService } from '../../../services/practiceSessionService';
import type { RoleplayDialogue } from './questTypes';
import {
  ROLEPLAY_CHARACTERS,
  cleanLearnerText,
  getCoachLabel,
  type SpeakerGender
} from './roleplayCharacters';
import { ConversationRolePicker } from './ConversationRolePicker';
import { ConversationSummaryCard } from './ConversationSummaryCard';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((evt: any) => void) | null;
  onerror: ((evt: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatEntry {
  role: 'PARTNER' | 'USER';
  textJp: string;
  reading?: string;
  meaningVi?: string;
  score?: number;
  feedbackVi?: string;
  betterPhrasingJp?: string;
  betterPhrasingVi?: string;
}

interface LiveConversationStageProps {
  milestone: Milestone;
  dialogue: RoleplayDialogue;
  sampleLines: SampleDialogueLine[];
  whitelistVocab: string[];
  whitelistGrammar: string[];
  aiSenseiEnabled: boolean;
  onCompleteSession: () => Promise<void>;
  onHasNextScenario: boolean;
  onNextScenario: () => void;
  onBackToSample: () => void;
}

const MAX_TURNS = 5;

export const LiveConversationStage: React.FC<LiveConversationStageProps> = ({
  milestone,
  dialogue,
  sampleLines,
  whitelistVocab,
  whitelistGrammar,
  aiSenseiEnabled,
  onCompleteSession,
  onHasNextScenario,
  onNextScenario,
  onBackToSample
}) => {
  const [learnerRole, setLearnerRole] = useState<SpeakerGender | null>(null);
  const partnerRole: SpeakerGender = learnerRole === 'female' ? 'male' : 'female';
  const partnerChar = ROLEPLAY_CHARACTERS[partnerRole];
  const learnerChar = learnerRole ? ROLEPLAY_CHARACTERS[learnerRole] : null;

  const goals = useMemo(
    () => [
      'Chào hỏi mở đầu tự nhiên',
      dialogue.requiredKeywords && dialogue.requiredKeywords.length > 0
        ? `Dùng từ khóa: ${dialogue.requiredKeywords.slice(0, 2).join(', ')}`
        : 'Vận dụng từ & mẫu câu bài học',
      'Kết thúc hội thoại lịch sự'
    ],
    [dialogue.requiredKeywords]
  );

  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [completedGoals, setCompletedGoals] = useState<string[]>([]);
  const [priorScores, setPriorScores] = useState<number[]>([]);
  const [priorErrors, setPriorErrors] = useState<string[]>([]);
  const [turnNumber, setTurnNumber] = useState(1);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<RoleplaySessionSummary | null>(null);
  const [coachLabel, setCoachLabel] = useState<string>('');
  const [hintJp, setHintJp] = useState<string>(dialogue.sampleAnswer || '');
  const [hintVi, setHintVi] = useState<string>('Gợi ý mẫu câu khởi đầu cho bạn.');
  const [showHint, setShowHint] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [showMeaning, setShowMeaning] = useState(true);
  const [rate, setRate] = useState<0.9 | 0.7>(0.9);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const speakAs = useCallback((text: string, gender: SpeakerGender) => {
    if (!text.trim()) return;
    void soundService.speakJapanese(text, rate, gender);
  }, [rate]);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);

  useEffect(() => () => { stopMic(); soundService.stop(); }, [stopMic]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [entries.length, summary]);

  const startWithRole = (chosen: SpeakerGender) => {
    stopMic();
    const other: SpeakerGender = chosen === 'female' ? 'male' : 'female';
    const otherChar = ROLEPLAY_CHARACTERS[other];
    const fallbackOpeningJp = other === 'male'
      ? 'はじめまして！はるとです。よろしく おねがいします。'
      : 'はじめまして！あおいです。よろしく おねがいします。';
    const fallbackOpeningVi = other === 'male'
      ? 'Rất vui được gặp bạn! Tôi là Haruto. Mong được giúp đỡ.'
      : 'Rất vui được gặp bạn! Tôi là Aoi. Mong được giúp đỡ.';
    const openingFromSample = sampleLines.find(ln => ln.speaker === other) || sampleLines[0];
    const openingJp = openingFromSample?.textJp || fallbackOpeningJp;
    const firstReplyHint = sampleLines.find(ln => ln.speaker === chosen);

    setLearnerRole(chosen);
    setEntries([{
      role: 'PARTNER',
      textJp: openingJp,
      reading: openingFromSample?.readingJp || '',
      meaningVi: openingFromSample?.meaningVi || fallbackOpeningVi
    }]);
    setCompletedGoals([]);
    setPriorScores([]);
    setPriorErrors([]);
    setTurnNumber(1);
    setDraft('');
    setErrorMsg(null);
    setSummary(null);
    setCoachLabel('');
    setShowHint(false);
    setHintJp(firstReplyHint?.textJp || (chosen === 'male' ? 'はじめまして、はるとです。どうぞ よろしく おねがいします。' : 'はじめまして、あおいです。どうぞ よろしく おねがいします。'));
    setHintVi(firstReplyHint?.meaningVi || `Gợi ý cách đáp lại lịch sự theo đúng vai ${ROLEPLAY_CHARACTERS[chosen].shortName} trước ${otherChar.shortName}.`);
    if (autoSpeak) void soundService.speakJapanese(openingJp, rate, other);
  };

  const handleToggleMic = () => {
    if (listening) { stopMic(); return; }
    setMicNote(null);
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicNote('Trình duyệt hiện chưa hỗ trợ nhận giọng nói trực tiếp. Bạn có thể gõ câu trả lời bên cạnh nhé.');
      return;
    }
    soundService.stop();
    try {
      const rec: BrowserSpeechRecognition = new SpeechRec();
      rec.lang = 'ja-JP';
      rec.interimResults = true;
      rec.continuous = false;
      recognitionRef.current = rec;
      setListening(true);
      rec.onresult = (evt: any) => {
        let combined = '';
        for (let i = 0; i < evt.results.length; i++) combined += evt.results[i][0]?.transcript || '';
        if (combined.trim()) setDraft(combined.trim());
      };
      rec.onerror = () => {
        setMicNote('Chưa nghe rõ giọng nói hoặc chưa cấp quyền micro. Bạn thử nói lại hoặc gõ câu trả lời nhé.');
        stopMic();
      };
      rec.onend = () => { setListening(false); recognitionRef.current = null; };
      rec.start();
    } catch {
      setMicNote('Không thể mở micro lúc này. Bạn có thể gõ câu trả lời tiếng Nhật.');
      stopMic();
    }
  };

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || sending || summary || !learnerRole || !aiSenseiEnabled) return;
    stopMic();
    setSending(true);
    setErrorMsg(null);
    try {
      const apiHistory: RoleplayTurnMessage[] = entries.map(e => ({ role: e.role === 'USER' ? 'USER' : 'SENSEI', text: e.textJp }));
      const samplePayload: RoleplayTurnMessage[] = sampleLines.slice(0, 6).map(l => ({ role: l.speaker === learnerRole ? 'USER' : 'SENSEI', text: l.textJp }));
      const res = await aiSenseiService.evaluateRoleplayTurn({
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
        scenarioTitle: dialogue.title,
        partnerName: partnerChar.shortName,
        partnerRole: partnerChar.subtitle,
        partnerGender: partnerRole,
        learnerRole,
        jlptLevel: milestone.jlptLevel || 'N5',
        partnerOpeningJp: entries[0]?.textJp || dialogue.partnerSpeechJp,
        partnerOpeningVi: entries[0]?.meaningVi || dialogue.partnerSpeechVi,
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
        sampleDialogue: samplePayload,
        priorScores,
        priorErrors
      });
      setEntries(prev => [
        ...prev,
        { role: 'USER', textJp: trimmed, score: res.turnScore, feedbackVi: cleanLearnerText(res.turnFeedbackVi), betterPhrasingJp: res.betterPhrasingJp, betterPhrasingVi: res.betterPhrasingVi },
        { role: 'PARTNER', textJp: res.replyJp, reading: res.replyReading, meaningVi: res.replyVi }
      ]);
      setCompletedGoals(res.completedGoals);
      setPriorScores(prev => [...prev, res.turnScore]);
      setPriorErrors(prev => [...prev, ...(res.particleErrors || [])]);
      setCoachLabel(getCoachLabel(res.coachMode));
      setHintJp(res.nextHintJp || '');
      setHintVi(res.nextHintVi || '');
      setShowHint(false);
      setDraft('');
      if (autoSpeak) void soundService.speakJapanese(res.replyJp, rate, partnerRole);
      if (res.sessionCompleted && res.finalSummary) {
        setSummary(res.finalSummary);
        if (res.finalSummary.averageScore >= 6) void onCompleteSession();
        const turnPreviews = [
          ...entries.map(e => ({ role: e.role === 'USER' ? learnerChar?.shortName || 'Học viên' : partnerChar.shortName, text: e.textJp })),
          { role: learnerChar?.shortName || 'Học viên', text: trimmed },
          { role: partnerChar.shortName, text: res.replyJp }
        ];
        void practiceSessionService.recordSession({
          skill: 'ROLEPLAY',
          level: milestone.jlptLevel || 'N5',
          refId: milestone.id,
          title: `${dialogue.title}`,
          scorePercent: Math.round(res.finalSummary.averageScore * 10),
          totalItems: res.finalSummary.totalTurns,
          correctItems: res.finalSummary.averageScore >= 6 ? res.finalSummary.totalTurns : Math.max(0, res.finalSummary.totalTurns - 1),
          weakItems: res.finalSummary.repeatedErrors || [],
          notes: res.finalSummary.naturalnessComment,
          turns: turnPreviews,
          coachMode: res.coachMode || 'AI_LIVE'
        });
      } else {
        setTurnNumber(prev => prev + 1);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Chưa gửi được câu trả lời lúc này. Bạn thử lại nhé.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmitFeedback = async (reason: string) => {
    const lastUser = [...entries].reverse().find(e => e.role === 'USER');
    if (!lastUser) return;
    await aiSenseiService.submitAppeal({
      milestoneId: milestone.id,
      milestoneTitle: milestone.title,
      questTitle: `Hội thoại: ${dialogue.title}`,
      promptText: dialogue.learnerPrompt,
      studentInput: lastUser.textJp,
      aiFeedback: lastUser.feedbackVi || '',
      aiScore: lastUser.score || 0,
      studentReason: reason
    });
  };

  if (!learnerRole) {
    return <ConversationRolePicker onSelectRole={startWithRole} onBackToSample={onBackToSample} />;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <img src={partnerChar.avatar} alt={partnerChar.name} className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">Đang trò chuyện cùng {partnerChar.name}</div>
              <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold">Lượt {Math.min(turnNumber, MAX_TURNS)}/{MAX_TURNS}{coachLabel ? ` • ${coachLabel}` : ''}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => setRate(prev => (prev === 0.9 ? 0.7 : 0.9))} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer">{rate}×</button>
            <button type="button" onClick={() => setAutoSpeak(v => !v)} aria-label={autoSpeak ? 'Tắt tự phát giọng nói' : 'Bật tự phát giọng nói'} className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${autoSpeak ? 'border-emerald-300 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400' : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-500'}`}>
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}<span>{autoSpeak ? 'Tự đọc' : 'Im lặng'}</span>
            </button>
            <button type="button" onClick={() => setShowMeaning(v => !v)} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer">{showMeaning ? 'Ẩn dịch' : 'Hiện dịch'}</button>
            <button type="button" onClick={() => setLearnerRole(null)} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer">Đổi vai</button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {goals.map(goal => {
            const done = completedGoals.includes(goal);
            return (
              <div key={goal} className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${done ? 'bg-emerald-600/15 border-emerald-400 text-emerald-900 dark:text-emerald-200' : 'bg-white/85 dark:bg-slate-900/65 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'}`}>
                {done ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" /> : <Circle className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{goal}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
        {entries.map((msg, idx) => {
          const isUser = msg.role === 'USER';
          return (
            <div key={idx} className="space-y-2">
              <div className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                <img src={isUser ? (learnerChar?.avatar || partnerChar.avatar) : partnerChar.avatar} alt={isUser ? (learnerChar?.shortName || 'Bạn') : partnerChar.shortName} className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700" />
                <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm space-y-1 border ${isUser ? 'bg-emerald-600 text-white border-emerald-600 rounded-tr-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 rounded-tl-sm'}`}>
                  <div className="flex items-start justify-between gap-2.5">
                    <p className="font-bold leading-relaxed" style={{ fontFamily: 'var(--font-jp, "Noto Sans JP", sans-serif)' }}>{msg.textJp}</p>
                    <button type="button" onClick={() => speakAs(msg.textJp, isUser ? learnerRole : partnerRole)} aria-label={isUser ? 'Nghe lại câu bạn nói' : 'Nghe lại câu đối tác'} className={`shrink-0 mt-0.5 cursor-pointer ${isUser ? 'text-white/90 hover:text-white' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  {!isUser && msg.reading && <p className="text-xs text-emerald-700 dark:text-emerald-400">{msg.reading}</p>}
                  {!isUser && showMeaning && msg.meaningVi && <p className="text-xs text-slate-600 dark:text-slate-400 italic pt-1 border-t border-slate-200/70 dark:border-slate-700/70">{msg.meaningVi}</p>}
                </div>
              </div>
              {isUser && typeof msg.score === 'number' && (
                <div className="ml-auto max-w-[82%] rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-amber-900 dark:text-amber-300">Nhận xét nhanh</span>
                    <span className={`px-2 py-0.5 rounded-full font-black text-[11px] ${msg.score >= 8 ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200'}`}>{msg.score}/10 điểm</span>
                  </div>
                  {msg.feedbackVi && <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{msg.feedbackVi}</p>}
                  {msg.betterPhrasingJp && (
                    <div className="rounded-lg bg-white/90 dark:bg-slate-900/80 border border-amber-200/70 dark:border-slate-700 px-2.5 py-2 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">Cách nói tự nhiên hơn:</span>
                        <button type="button" onClick={() => speakAs(msg.betterPhrasingJp!, learnerRole)} className="text-emerald-700 dark:text-emerald-400 cursor-pointer" aria-label="Nghe cách nói tự nhiên hơn"><Volume2 className="w-3.5 h-3.5" /></button>
                      </div>
                      <p className="font-bold text-slate-900 dark:text-slate-100" style={{ fontFamily: 'var(--font-jp, "Noto Sans JP", sans-serif)' }}>{msg.betterPhrasingJp}</p>
                      {msg.betterPhrasingVi && <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">{msg.betterPhrasingVi}</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={chatEndRef} />
      </div>

      {summary ? (
        <ConversationSummaryCard
          summary={summary}
          onChangeRoleRetry={() => setLearnerRole(null)}
          hasNextScenario={onHasNextScenario}
          onNextScenario={onNextScenario}
          onSubmitFeedback={handleSubmitFeedback}
        />
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button type="button" onClick={() => setShowHint(v => !v)} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-bold cursor-pointer">
              <Lightbulb className="w-3.5 h-3.5" /><span>{showHint ? 'Ẩn gợi ý trả lời' : 'Gợi ý câu trả lời'}</span>
            </button>
            <button type="button" onClick={onBackToSample} className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:underline cursor-pointer">Nghe lại hội thoại mẫu</button>
          </div>
          {showHint && (hintJp || hintVi) && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 px-3.5 py-2.5 text-xs space-y-1">
              {hintJp && (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100" style={{ fontFamily: 'var(--font-jp, "Noto Sans JP", sans-serif)' }}>{hintJp}</span>
                  <button type="button" onClick={() => speakAs(hintJp, learnerRole)} className="text-amber-800 dark:text-amber-300 cursor-pointer" aria-label="Nghe câu gợi ý"><Volume2 className="w-4 h-4" /></button>
                </div>
              )}
              {hintVi && <p className="text-slate-600 dark:text-slate-400">{hintVi}</p>}
            </div>
          )}
          {(errorMsg || micNote) && (
            <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">{errorMsg || micNote}</div>
          )}
          <div className="flex items-end gap-2">
            <button type="button" onClick={handleToggleMic} aria-label={listening ? 'Dừng nói' : 'Nói tiếng Nhật bằng micro'} title={listening ? 'Dừng thu giọng nói' : 'Nói bằng micro'} className={`h-11 w-11 rounded-xl shrink-0 inline-flex items-center justify-center cursor-pointer transition-colors ${listening ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-700'}`}>
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <textarea rows={2} value={draft} onChange={e => setDraft(e.target.value)} placeholder={listening ? 'Đang lắng nghe bạn nói tiếng Nhật...' : 'Nói qua micro hoặc gõ câu tiếng Nhật của bạn...'} className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500" style={{ fontFamily: 'var(--font-jp, "Noto Sans JP", sans-serif)' }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleSend(); } }} />
            <button type="button" disabled={!aiSenseiEnabled || !draft.trim() || sending} onClick={() => void handleSend()} className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed shrink-0">
              <Send className="w-3.5 h-3.5" /><span>{sending ? 'Đang đáp...' : 'Gửi'}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Bạn có thể nói trực tiếp bằng micro hoặc gõ câu rồi nhấn Enter để gửi.</p>
        </div>
      )}
    </div>
  );
};

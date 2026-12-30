import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Copy,
  Crown,
  Flag,
  Flame,
  Play,
  RotateCcw,
  Share2,
  Trash2,
  Trophy,
  Users,
  Volume2,
  XCircle
} from 'lucide-react';
import {
  communityArenaService,
  type ArenaRoomSnapshot,
  type ArenaSubmitResult
} from '../../services/communityArenaService';
import { authService } from '../../services/authService';
import { soundService } from '../../services/soundService';

interface ArenaRoomSessionProps {
  initialRoom: ArenaRoomSnapshot;
  onRematch: (quizSetId: string, solo: boolean) => Promise<void>;
  onExit: () => void;
}

const ITEM_TYPE_LABEL: Record<string, string> = {
  VOCABULARY: 'Từ vựng',
  KANJI: 'Kanji',
  GRAMMAR: 'Ngữ pháp'
};

const ITEM_TYPE_BADGE: Record<string, string> = {
  VOCABULARY: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  KANJI: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  GRAMMAR: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800'
};

export const ArenaRoomSession: React.FC<ArenaRoomSessionProps> = ({ initialRoom, onRematch, onExit }) => {
  const currentUser = authService.getCurrentUser();
  const [room, setRoom] = useState<ArenaRoomSnapshot>(initialRoom);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [lastFeedback, setLastFeedback] = useState<ArenaSubmitResult | null>(null);
  const [pendingNextRoom, setPendingNextRoom] = useState<ArenaRoomSnapshot | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(initialRoom.secondsPerQuestion);
  const questionStartRef = useRef<number>(Date.now());
  const [srsSavedCount, setSrsSavedCount] = useState<number | null>(null);

  const activeQuestion = lastFeedback ? null : room.currentQuestion;
  const activeQuestionId = activeQuestion?.id;
  const displayParticipants = pendingNextRoom?.participants || room.participants;
  const showResults = room.status === 'FINISHED' || (Boolean(room.me?.finished) && !lastFeedback);

  // Sync room state every 2s cleanly while waiting or competing
  useEffect(() => {
    const timer = setInterval(() => {
      if (lastFeedback) return;
      communityArenaService.getRoom(room.id)
        .then(next => setRoom(next))
        .catch(() => {});
    }, 2000);
    return () => clearInterval(timer);
  }, [room.id, lastFeedback]);

  // Reset per-question timer
  useEffect(() => {
    if (room.status !== 'PLAYING' || !activeQuestionId) return;
    setTimeLeft(room.secondsPerQuestion);
    questionStartRef.current = Date.now();
    const tick = setInterval(() => {
      const elapsedSec = (Date.now() - questionStartRef.current) / 1000;
      const rem = Math.max(0, Math.ceil(room.secondsPerQuestion - elapsedSec));
      setTimeLeft(rem);
      if (rem <= 0) {
        clearInterval(tick);
        void handleAnswer(activeQuestionId, '');
      }
    }, 250);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.status, activeQuestionId, room.secondsPerQuestion]);

  // Keyboard shortcuts: 1-4 / A-D to answer, Enter / Space for next question
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (lastFeedback && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleContinueNext();
        return;
      }
      if (room.status === 'PLAYING' && activeQuestion && !busy) {
        const keyMap: Record<string, string> = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', a: 'A', b: 'B', c: 'C', d: 'D' };
        const chosen = keyMap[e.key.toLowerCase()];
        if (chosen && activeQuestion.options.some(o => o.id === chosen)) {
          e.preventDefault();
          void handleAnswer(activeQuestion.id, chosen);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.status, activeQuestion, lastFeedback, busy, pendingNextRoom]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {}
  };

  const handleCopySummary = async () => {
    const lines = [
      `KIZUNA - Phòng Ôn Tập Cộng Đồng: ${room.quizTitle} (${room.level})`,
      `Mã phòng: ${room.roomCode}`,
      ...displayParticipants.slice(0, 5).map(p => `#${p.rank} ${p.username}: ${p.score}đ (${p.correctCount}/${room.questionCount} đúng)`)
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {}
  };

  const handleToggleReady = async () => {
    setBusy(true);
    setNotice(null);
    try {
      setRoom(await communityArenaService.toggleReady(room.id));
    } catch (err: any) {
      setNotice(err?.message || 'Không thể cập nhật trạng thái.');
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    setBusy(true);
    setNotice(null);
    try {
      setRoom(await communityArenaService.startRoom(room.id));
    } catch (err: any) {
      setNotice(err?.message || 'Chưa thể bắt đầu phiên ôn tập.');
    } finally {
      setBusy(false);
    }
  };

  const handleForceFinish = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const finished = await communityArenaService.finishRoom(room.id);
      setRoom(finished);
      setLastFeedback(null);
      setPendingNextRoom(null);
    } catch (err: any) {
      setNotice(err?.message || 'Không thể kết thúc phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseWaitingRoom = async () => {
    setBusy(true);
    try {
      await communityArenaService.closeRoom(room.id);
      onExit();
    } catch (err: any) {
      setNotice(err?.message || 'Không thể đóng phòng.');
      setBusy(false);
    }
  };

  const handleAnswer = async (questionId: string, optionId: string) => {
    if (busy || lastFeedback) return;
    setBusy(true);
    setNotice(null);
    try {
      const elapsed = Math.max(100, Date.now() - questionStartRef.current);
      const res = await communityArenaService.submitAnswer(room.id, {
        questionId,
        selectedOptionId: optionId || 'TIMEOUT',
        responseTimeMs: elapsed
      });
      setLastFeedback(res);
      setPendingNextRoom(res.room);
    } catch (err: any) {
      setNotice(err?.message || 'Không gửi được đáp án.');
    } finally {
      setBusy(false);
    }
  };

  const handleContinueNext = () => {
    if (pendingNextRoom) setRoom(pendingNextRoom);
    setLastFeedback(null);
    setPendingNextRoom(null);
  };

  const handleSaveWeakSrs = async () => {
    setBusy(true);
    try {
      setSrsSavedCount(await communityArenaService.saveWeakToSrs(room.id));
    } catch (err: any) {
      setNotice(err?.message || 'Không thể lưu thẻ yếu vào SRS.');
    } finally {
      setBusy(false);
    }
  };

  const handleExitCleanly = async () => {
    if (room.solo && room.status !== 'FINISHED') {
      try {
        await communityArenaService.closeRoom(room.id);
      } catch {}
    }
    onExit();
  };

  const unreadyOthers = displayParticipants.filter(p => !p.isHost && !p.ready).length;
  const isMe = (userId: string) => Boolean(currentUser?.id && currentUser.id === userId);
  const topThree = displayParticipants.slice(0, 3);

  return (
    <div className="max-w-6xl mx-auto pb-16 space-y-5">
      {/* Top Action Bar aligned with JLPT Exam Room */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void handleExitCleanly()}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-rose-400 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Quay lại danh sách
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-black font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Mã phòng: {room.roomCode} {copiedCode ? '(Đã chép)' : ''}
          </button>
          <span className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300">
            {room.level} · {room.questionCount} câu · {room.secondsPerQuestion}s/câu
          </span>
          {room.isHost && room.status === 'PLAYING' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleForceFinish()}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" /> Kết thúc sớm
            </button>
          )}
          {room.isHost && room.status === 'WAITING' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCloseWaitingRoom()}
              className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Đóng phòng
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. WAITING LOBBY */}
      {room.status === 'WAITING' && (
        <div className="rounded-3xl bg-gradient-to-br from-white to-stone-50 dark:from-slate-900 dark:to-slate-900/95 border border-slate-200 dark:border-slate-800 border-l-4 border-l-rose-600 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-bold border border-rose-200 dark:border-rose-800">
              <Users className="w-3.5 h-3.5" /> Phòng chờ · {room.readyCount}/{displayParticipants.length} sẵn sàng
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-jp-serif">{room.quizTitle}</h2>
            <p className="text-xs text-slate-500">
              Chủ phòng là người vào đầu tiên (<b>{room.hostUsername}</b>). Gửi mã <b className="font-mono text-rose-600">{room.roomCode}</b> để mọi người cùng vào và bấm Sẵn sàng.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {displayParticipants.map(p => (
              <div
                key={p.userId}
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${
                  p.ready
                    ? 'bg-teal-50/80 border-teal-300 dark:bg-teal-950/30 dark:border-teal-800'
                    : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                    {p.isHost && <Crown className="w-4 h-4 text-amber-500 shrink-0" />}
                    <span className="truncate">{p.fullName || p.username}</span>
                    {isMe(p.userId) && <span className="text-[10px] font-bold text-rose-600">(Bạn)</span>}
                  </div>
                  <div className="text-[11px] text-slate-500">{p.isHost ? 'Chủ phòng' : 'Thành viên'}</div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  p.ready ? 'bg-teal-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}>
                  {p.ready ? 'Sẵn sàng' : 'Đang chờ'}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleReady()}
              className={`px-5 py-2.5 rounded-xl font-extrabold text-sm cursor-pointer border transition-colors ${
                room.me?.ready
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                  : 'bg-teal-50 text-teal-800 border-teal-400 dark:bg-teal-950/60 dark:text-teal-300 hover:bg-teal-600 hover:text-white'
              }`}
            >
              {room.me?.ready ? 'Hủy sẵn sàng' : 'Tôi đã sẵn sàng'}
            </button>

            {room.isHost && (
              <button
                type="button"
                disabled={busy || unreadyOthers > 0}
                onClick={() => void handleStart()}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-400 text-white font-extrabold text-sm flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <Play className="w-4 h-4" />
                {unreadyOthers > 0 ? `Chờ ${unreadyOthers} bạn sẵn sàng` : 'Bắt đầu làm bài'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2. ACTIVE QUESTION & LIVE STANDINGS */}
      {room.status === 'PLAYING' && !showResults && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-5">
            {lastFeedback ? (
              <div className="space-y-4 text-center py-4">
                {lastFeedback.correct ? (
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                ) : (
                  <XCircle className="w-12 h-12 text-rose-600 mx-auto" />
                )}
                <h3 className={`text-xl font-black ${lastFeedback.correct ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                  {lastFeedback.correct ? `Chính xác! +${lastFeedback.pointsAwarded} điểm` : 'Chưa đúng rồi!'}
                </h3>
                <div className="text-sm text-slate-700 dark:text-slate-200 bg-stone-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-left space-y-1">
                  <div><b>Đáp án đúng:</b> {lastFeedback.correctLabel}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">{lastFeedback.explanation}</div>
                </div>
                <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span>Tổng điểm: <b className="text-rose-600 dark:text-rose-400">{lastFeedback.updatedScore}</b></span>
                  <span className="inline-flex items-center gap-1 text-amber-600"><Flame className="w-3.5 h-3.5" /> Chuỗi: {lastFeedback.streak}</span>
                </div>
                <button
                  type="button"
                  onClick={handleContinueNext}
                  className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm cursor-pointer transition-colors"
                >
                  {lastFeedback.participantFinished ? 'Xem kết quả & bảng xếp hạng' : 'Câu tiếp theo (Enter)'}
                </button>
              </div>
            ) : activeQuestion ? (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-black border ${ITEM_TYPE_BADGE[activeQuestion.itemType] || ITEM_TYPE_BADGE.VOCABULARY}`}>
                    {ITEM_TYPE_LABEL[activeQuestion.itemType] || activeQuestion.itemType} · Câu {activeQuestion.index}/{activeQuestion.total}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void soundService.speakJapanese(activeQuestion.prompt)}
                      aria-label="Nghe phát âm tiếng Nhật"
                      className="px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Nghe
                    </button>
                    <span className={`px-3 py-1 rounded-full text-xs font-black flex items-center gap-1 ${
                      timeLeft <= 5 ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}>
                      <Clock className="w-3.5 h-3.5" /> {timeLeft}s
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${timeLeft <= 5 ? 'bg-rose-600' : 'bg-teal-600'}`}
                    style={{ width: `${Math.min(100, (timeLeft / Math.max(1, room.secondsPerQuestion)) * 100)}%` }}
                  />
                </div>
                <div className="py-6 text-center">
                  <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white font-jp-serif leading-snug">
                    {activeQuestion.prompt}
                  </div>
                  <p className="text-xs text-slate-500 mt-2">
                    Chọn nghĩa tiếng Việt chính xác nhất · Phím tắt <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">1–4</kbd> hoặc <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">A–D</kbd>
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeQuestion.options.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAnswer(activeQuestion.id, opt.id)}
                      className="p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-rose-500 dark:hover:border-rose-500 bg-stone-50/70 dark:bg-slate-800/60 hover:bg-rose-50/60 dark:hover:bg-rose-950/30 text-left flex items-center gap-3 cursor-pointer transition-all"
                    >
                      <span className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-black text-rose-700 dark:text-rose-400 shrink-0">
                        {opt.id}
                      </span>
                      <span className="font-bold text-sm text-slate-900 dark:text-white">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>

          <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3 h-fit">
            <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" /> Xếp hạng trực tiếp
            </div>
            <div className="space-y-2.5">
              {displayParticipants.map(p => {
                const progressPct = Math.round((p.answeredCount / Math.max(1, room.questionCount)) * 100);
                return (
                  <div
                    key={p.userId}
                    className={`text-xs p-3 rounded-xl border space-y-1.5 ${
                      isMe(p.userId)
                        ? 'bg-rose-50/60 dark:bg-rose-950/25 border-rose-200 dark:border-rose-900'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-100 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-black text-slate-500 w-5">#{p.rank}</span>
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {p.username}{isMe(p.userId) ? ' (Bạn)' : ''}
                        </span>
                      </div>
                      <span className="font-black text-rose-700 dark:text-rose-400 shrink-0">{p.score} đ</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div className="h-full bg-rose-500 transition-all" style={{ width: `${progressPct}%` }} />
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {p.answeredCount}/{room.questionCount}
                        {p.streak >= 2 ? ` · ${p.streak}🔥` : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. RESULTS PODIUM, RANKING & ERROR ANALYSIS */}
      {showResults && (
        <div className="space-y-5">
          <div className="rounded-3xl bg-gradient-to-br from-white to-stone-50 dark:from-slate-900 dark:to-slate-900/95 border border-slate-200 dark:border-slate-800 border-l-4 border-l-rose-600 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2 font-jp-serif">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  Kết quả & Bảng xếp hạng phòng
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {room.status === 'PLAYING'
                    ? 'Bạn đã hoàn tất bài — bảng đang tiếp tục cập nhật khi thành viên khác nộp bài.'
                    : 'Phiên ôn tập đã hoàn tất.'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => void handleCopySummary()}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" /> {copiedSummary ? 'Đã chép kết quả' : 'Chia sẻ bảng điểm'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onRematch(room.quizSetId, displayParticipants.length <= 1)}
                  className="px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Chơi lại bộ mới
                </button>
                {room.errorAnalysis && room.errorAnalysis.missedQuestions.length > 0 && (
                  <button
                    type="button"
                    disabled={busy || srsSavedCount !== null}
                    onClick={() => void handleSaveWeakSrs()}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-800/60 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    {srsSavedCount !== null
                      ? `Đã đưa ${srsSavedCount} thẻ vào FSRS-5`
                      : `Đưa ${room.errorAnalysis.missedQuestions.length} từ sai vào SRS`}
                  </button>
                )}
              </div>
            </div>

            {room.me && room.errorAnalysis && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                  <div className="text-2xl font-black text-rose-700 dark:text-rose-400">{room.me.score}</div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Tổng điểm</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800">
                  <div className="text-2xl font-black text-teal-700 dark:text-teal-400">{room.errorAnalysis.accuracyPct}%</div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Chính xác</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <div className="text-2xl font-black text-amber-700 dark:text-amber-400">{room.me.bestStreak}</div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Chuỗi đúng dài nhất</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-2xl font-black text-slate-900 dark:text-white">
                    {(room.errorAnalysis.avgResponseTimeMs / 1000).toFixed(1)}s
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">TB / câu</div>
                </div>
              </div>
            )}

            {/* Top 3 podium when multiple participants */}
            {topThree.length >= 2 && (
              <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end pt-2">
                {[topThree[1], topThree[0], topThree[2]].map((p, idx) => {
                  if (!p) return <div key={idx} />;
                  const isFirst = p.rank === 1;
                  return (
                    <div
                      key={p.userId}
                      className={`rounded-2xl border p-3 text-center ${
                        isFirst
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 pb-6 pt-4'
                          : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 py-3'
                      }`}
                    >
                      <div className={`text-xs font-black ${isFirst ? 'text-amber-600' : 'text-slate-500'}`}>
                        HẠNG #{p.rank}
                      </div>
                      <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate mt-1">{p.username}</div>
                      <div className="font-black text-rose-600 dark:text-rose-400 text-xs mt-0.5">{p.score} đ</div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2">
              {displayParticipants.map(p => (
                <div
                  key={p.userId}
                  className={`flex items-center justify-between p-3 rounded-2xl border text-xs ${
                    p.rank === 1
                      ? 'bg-amber-50/70 border-amber-300 dark:bg-amber-950/30 dark:border-amber-800'
                      : isMe(p.userId)
                      ? 'bg-rose-50/50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900'
                      : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-black">
                      #{p.rank}
                    </span>
                    <div>
                      <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1">
                        {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                        {p.username}{isMe(p.userId) ? ' (Bạn)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Đúng {p.correctCount}/{room.questionCount} · TB {(p.avgResponseTimeMs / 1000).toFixed(1)}s
                      </div>
                    </div>
                  </div>
                  <div className="font-black text-base text-rose-700 dark:text-rose-400">{p.score} đ</div>
                </div>
              ))}
            </div>
          </div>

          {room.errorAnalysis && (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white font-jp-serif">
                Phân tích lỗi sai theo kỹ năng
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {room.errorAnalysis.categoryBreakdown.map(c => {
                  const pct = c.total === 0 ? 0 : Math.round((c.correct * 100) / c.total);
                  return (
                    <div key={c.itemType} className="p-3.5 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <div className="flex justify-between text-xs font-bold">
                        <span>{ITEM_TYPE_LABEL[c.itemType] || c.itemType}</span>
                        <span>{c.correct}/{c.total} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {room.me && room.me.answeredCount === 0 ? (
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                  Bạn chưa trả lời câu hỏi nào trước khi phiên kết thúc.
                </div>
              ) : room.errorAnalysis.missedQuestions.length === 0 ? (
                <div className="text-xs font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                  {room.me && room.me.answeredCount < room.questionCount
                    ? `Bạn trả lời đúng toàn bộ ${room.me.answeredCount} câu đã làm (còn ${room.questionCount - room.me.answeredCount} câu chưa trả lời).`
                    : 'Xuất sắc! Bạn trả lời đúng 100% câu hỏi trong bài này.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Chi tiết {room.errorAnalysis.missedQuestions.length} câu làm sai:
                  </div>
                  {room.errorAnalysis.missedQuestions.map(m => (
                    <div key={m.questionId} className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-base text-slate-900 dark:text-white font-jp-serif">{m.prompt}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${ITEM_TYPE_BADGE[m.itemType] || ITEM_TYPE_BADGE.VOCABULARY}`}>
                          {ITEM_TYPE_LABEL[m.itemType] || m.itemType}
                        </span>
                      </div>
                      <div className="text-rose-700 dark:text-rose-400">Bạn chọn: <b>{m.selectedLabel}</b></div>
                      <div className="text-emerald-700 dark:text-emerald-400">Đáp án đúng: <b>{m.correctLabel}</b></div>
                      <div className="text-slate-600 dark:text-slate-400">{m.explanation}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

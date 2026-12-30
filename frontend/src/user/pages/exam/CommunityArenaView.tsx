import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FileText,
  Lightbulb,
  RefreshCw,
  Search,
  Target,
  Trash2,
  Trophy,
  Users,
  X
} from 'lucide-react';
import {
  communityArenaService,
  type ArenaOpenRoom,
  type ArenaQuizSetSummary,
  type ArenaRoomSnapshot
} from '../../services/communityArenaService';
import { ArenaRoomSession } from './ArenaRoomSession';

const ARENA_LEVEL_FILTERS = [
  { id: 'ALL', label: 'Tất cả cấp độ', kanji: '全' },
  { id: 'N5', label: 'N5 Nhập môn', kanji: '入門' },
  { id: 'N4', label: 'N4 Sơ cấp', kanji: '初級' },
  { id: 'N3', label: 'N3 Trung cấp', kanji: '中級' },
  { id: 'N2', label: 'N2 Trung thượng', kanji: '中上' },
  { id: 'N1', label: 'N1 Thượng cấp', kanji: '上級' }
];

export const CommunityArenaView: React.FC = () => {
  const [sets, setSets] = useState<ArenaQuizSetSummary[]>([]);
  const [rooms, setRooms] = useState<ArenaOpenRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<ArenaRoomSnapshot | null>(null);

  const loadLobby = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [s, r] = await Promise.all([
        communityArenaService.listPublishedSets(),
        communityArenaService.listOpenRooms()
      ]);
      setSets(s);
      setRooms(r);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Cần đăng nhập với phiên Backend hợp lệ để mở Phòng Ôn Tập Cộng Đồng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLobby();
  }, []);

  const filteredSets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sets.filter(s => {
      const levelOk = levelFilter === 'ALL' || s.level === 'MIXED' || s.level?.toUpperCase() === levelFilter;
      const queryOk = !q || s.title.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q);
      return levelOk && queryOk;
    });
  }, [sets, levelFilter, searchQuery]);

  const handleOpenRoom = async (quizSetId: string, solo: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      setActiveRoom(await communityArenaService.createRoom(quizSetId, solo));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể mở phòng lúc này.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (code: string) => {
    if (!code.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      setActiveRoom(await communityArenaService.joinRoom(code.trim().toUpperCase()));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không tìm thấy phòng đang chờ với mã này.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseLobbyRoom = async (roomId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await communityArenaService.closeRoom(roomId);
      setRooms(prev => prev.filter(r => r.id !== roomId));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể đóng phòng này.');
    } finally {
      setBusy(false);
    }
  };

  if (activeRoom) {
    return (
      <ArenaRoomSession
        initialRoom={activeRoom}
        onRematch={async (quizSetId, solo) => {
          const fresh = await communityArenaService.createRoom(quizSetId, solo);
          setActiveRoom(fresh);
        }}
        onExit={() => {
          setActiveRoom(null);
          void loadLobby();
        }}
      />
    );
  }

  return (
    <div className="max-w-6xl mx-auto pb-16 space-y-5">
      {/* Header matching ExamCatalogView JLPT tone */}
      <div className="bg-gradient-to-br from-white to-stone-50 dark:from-slate-900 dark:to-slate-900/95 border border-slate-200 dark:border-slate-800 border-l-4 border-l-rose-600 rounded-2xl p-5 sm:p-7 shadow-xs transition-colors space-y-3.5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white m-0 font-jp-serif">
            Phòng Ôn Tập Cộng Đồng
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              {sets.length} bộ bài tập lớn
            </span>
            <button
              type="button"
              onClick={() => void loadLobby()}
              aria-label="Làm mới danh sách"
              className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-rose-400 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        <div className="flex gap-2.5 flex-wrap">
          <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
            <Target size={14} className="text-rose-600 dark:text-rose-400" />
            <span>Câu hỏi sinh theo Whitelist từ vựng, Kanji & ngữ pháp của Admin</span>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
            <Users size={14} className="text-teal-600 dark:text-teal-400" />
            <span>Chủ phòng điều phối sẵn sàng · Đua điểm tốc độ & chuỗi đúng</span>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
            <Trophy size={14} className="text-amber-600 dark:text-amber-400" />
            <span>Bảng xếp hạng, phân tích lỗi & đồng bộ từ sai về FSRS-5</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1 max-w-md">
          <input
            value={joinCode}
            onChange={e => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Nhập mã phòng 6 ký tự để tham gia..."
            maxLength={6}
            onKeyDown={e => {
              if (e.key === 'Enter' && joinCode.trim()) void handleJoinRoom(joinCode);
            }}
            className="w-full sm:flex-1 h-11 min-h-[44px] py-2.5 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 text-xs sm:text-sm font-mono uppercase outline-none focus:border-rose-500 transition-colors shrink-0"
          />
          <button
            type="button"
            disabled={busy || !joinCode.trim()}
            onClick={() => void handleJoinRoom(joinCode)}
            className="h-11 min-h-[44px] px-5 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-rose-600 dark:hover:bg-rose-600 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors shrink-0"
          >
            Vào phòng
          </button>
        </div>
      </div>

      {/* Level filter pills matching ExamCatalogView */}
      <div className="flex gap-2 flex-wrap">
        {ARENA_LEVEL_FILTERS.map(lvl => {
          const isSelected = levelFilter === lvl.id;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => setLevelFilter(lvl.id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all flex items-center gap-1.5 border ${
                isSelected
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600'
              }`}
            >
              <span className={`text-[11px] font-black font-jp-serif ${isSelected ? 'opacity-95' : 'opacity-70'}`}>
                {lvl.kanji}
              </span>
              <span>{lvl.label}</span>
            </button>
          );
        })}
      </div>

      {/* Search & count bar */}
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
          Tìm thấy <span className="text-rose-600 dark:text-rose-400 font-black">{filteredSets.length}</span> bộ bài tập cộng đồng:
        </div>
        <div className="relative min-w-[260px] w-full sm:w-72">
          <Search size={15} className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm theo chủ đề, bài học..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full py-2 pl-9 pr-8 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 text-xs sm:text-sm outline-none focus:border-rose-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Active Waiting Rooms (only joinable group lobbies; solo & started rooms are hidden) */}
      {rooms.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-rose-600" /> Phòng chờ đang mở ({rooms.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map(r => (
              <div
                key={r.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/70 border-l-4 border-l-rose-600 p-4 flex flex-col justify-between gap-3 text-xs shadow-2xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-extrabold text-sm text-slate-900 dark:text-white font-jp-serif">
                      {r.quizTitle}
                    </div>
                    <span className="font-mono font-black px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0">
                      {r.roomCode}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Chủ phòng: <b className="text-slate-700 dark:text-slate-200">{r.hostUsername}</b> • {r.participantCount} người ({r.readyCount} sẵn sàng) •{' '}
                    <span className="text-teal-600 font-bold">Đang chờ</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleJoinRoom(r.roomCode)}
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-400 text-white font-bold cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    Tham gia phòng
                  </button>
                  {r.isHost && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCloseLobbyRoom(r.id)}
                      aria-label="Đóng phòng đang chờ"
                      title="Đóng phòng đang chờ"
                      className="px-3 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Published Admin Quiz Set Cards matching ExamCatalogView card DNA */}
      {loading ? (
        <div className="p-14 text-center text-slate-500 text-sm flex flex-col items-center gap-3">
          <div className="w-7 h-7 border-[3px] border-slate-200 dark:border-slate-700 border-t-rose-600 rounded-full animate-spin" />
          <span>Đang nạp danh sách bài tập cộng đồng...</span>
        </div>
      ) : filteredSets.length === 0 ? (
        <div className="p-10 text-center text-xs sm:text-sm text-slate-500 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40">
          Không tìm thấy bài tập lớn nào phù hợp bộ lọc. Quản trị viên có thể tạo thêm trong mục <b>Bài tập cộng đồng</b> ở Admin OS.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSets.map(s => (
            <div
              key={s.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col transition-all duration-150 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-rose-400 dark:hover:border-rose-500"
            >
              <div className="flex justify-between items-center mb-2.5">
                <span className="bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-md px-2 py-0.5 text-[11px] font-black">
                  {s.level}
                </span>
                <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-semibold">
                  <Clock size={13} /> {s.secondsPerQuestion}s / câu
                </span>
              </div>

              <h3 className="text-base sm:text-[17px] font-extrabold text-slate-900 dark:text-white m-0 mb-1.5 font-jp-serif">
                {s.title}
              </h3>

              {s.description && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3 line-clamp-2">
                  {s.description}
                </p>
              )}

              <div className="flex gap-1.5 flex-wrap mb-4">
                <span className="inline-flex items-center gap-1 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                  <FileText size={12} /> {s.questionCount} câu hỏi
                </span>
                <span className="inline-flex items-center gap-1 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                  {s.vocabCount} từ · {s.kanjiCount} Kanji · {s.grammarCount} NP
                </span>
                {s.waitingRoomsCount > 0 && (
                  <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                    {s.waitingRoomsCount} phòng đang chờ
                  </span>
                )}
              </div>

              <div className="mt-auto grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleOpenRoom(s.id, false)}
                  className="w-full py-2.5 px-2 rounded-xl font-bold text-xs sm:text-[13px] text-white bg-slate-800 dark:bg-slate-700 hover:bg-rose-600 dark:hover:bg-rose-600 cursor-pointer transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <span>Mở phòng nhóm</span>
                  <ArrowRight size={13} />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleOpenRoom(s.id, true)}
                  className="w-full py-2.5 px-2 rounded-xl font-bold text-xs sm:text-[13px] bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-600 hover:text-white hover:border-teal-600 dark:hover:bg-teal-600 dark:hover:text-white cursor-pointer transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Lightbulb size={13} />
                  <span>Luyện nhanh</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

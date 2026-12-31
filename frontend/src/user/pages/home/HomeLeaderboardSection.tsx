import React, { useState } from 'react';
import { Crown, Flame, Trophy, Zap } from 'lucide-react';
import type { User } from '../../types/auth';
import type { LeaderboardMode, RankTier, UserLeaderboardItem } from '../../types/ranking';

export interface RankMeta {
  kanji: string;
  titleJp: string;
  accentColor: string;
  bgTone: string;
}

interface HomeLeaderboardSectionProps {
  user: User | null;
  leaderboard: UserLeaderboardItem[];
  leaderboardMode: LeaderboardMode;
  loadingLeaderboard: boolean;
  currentWeekKey: string;
  daysRemainingInWeek: number;
  userWeeklyXp: number;
  userTotalXp: number;
  userPosition: number | null;
  currentRank: RankTier;
  currentRankMeta: RankMeta;
  nextRankInfo: { nextTier: RankTier | null; pointsNeeded: number };
  nextRankMeta: RankMeta | null;
  getRankMeta: (tierId?: string) => RankMeta;
  onChangeMode: (mode: LeaderboardMode) => void;
}

export const HomeLeaderboardSection: React.FC<HomeLeaderboardSectionProps> = ({
  user,
  leaderboard,
  leaderboardMode,
  loadingLeaderboard,
  currentWeekKey,
  daysRemainingInWeek,
  userWeeklyXp,
  userTotalXp,
  userPosition,
  currentRank,
  currentRankMeta,
  nextRankInfo,
  nextRankMeta,
  getRankMeta,
  onChangeMode
}) => {
  const [expanded, setExpanded] = useState(false);
  const visibleRows = expanded ? leaderboard.slice(0, 10) : leaderboard.slice(0, 5);

  return (
  <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 border border-emerald-100 dark:border-slate-800 shadow-md shadow-emerald-950/5 space-y-5 transition-colors">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
          <span className="hanko-seal px-2 py-0.2 text-[11px]">誉</span>
          <span className="bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800 px-3 py-0.5 rounded-full text-xs font-bold font-jp-sans flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>
              {leaderboardMode === 'weekly'
                ? `BXH TUẦN ${currentWeekKey} • CÒN ${daysRemainingInWeek} NGÀY`
                : '順位表 • BẢNG XẾP HẠNG TÍCH LŨY (XP)'}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
            Bảng Xếp Hạng
          </h2>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onChangeMode('weekly')}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                leaderboardMode === 'weekly'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-emerald-700'
              }`}
            >
              Tuần này
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('all_time')}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                leaderboardMode === 'all_time'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600'
              }`}
            >
              Tích lũy XP
            </button>
          </div>
        </div>
      </div>

      {user && (
        <div className="bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 px-4 py-2 rounded-2xl flex items-center gap-3 self-start sm:self-auto">
          <div className="text-right">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
              {leaderboardMode === 'weekly' ? `Tuần này: ${userWeeklyXp.toLocaleString()} XP` : 'Thứ hạng tích lũy'}
            </div>
            <div className="text-sm font-black text-emerald-800 dark:text-emerald-300 font-jp-sans">
              {userPosition ? `#${userPosition} / ${leaderboard.length} học viên` : 'Chưa xếp hạng'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-sm shadow-sm font-jp-serif">
            {userPosition ? `${userPosition}位` : '—'}
          </div>
        </div>
      )}
    </div>

    {user && (
      <div className="bg-gradient-to-r from-emerald-50/90 via-teal-50/60 to-emerald-50/90 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 shadow-2xs border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-900 dark:text-emerald-300 font-jp-serif font-black text-lg">
            {currentRankMeta.kanji}
          </span>
          <div>
            <div className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <span>Bậc hiện tại: {currentRank.name}</span>
              <span className="text-emerald-800 dark:text-emerald-300 font-bold bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 text-xs flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
                <span>{userTotalXp.toLocaleString()} XP</span>
              </span>
            </div>
            <div className="text-slate-600 dark:text-slate-400 mt-0.5">
              {currentRank.description}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          {nextRankInfo.nextTier ? (
            <div className="bg-white/95 dark:bg-slate-900/95 border border-amber-200 dark:border-amber-800/60 px-3.5 py-1.5 rounded-xl text-center shadow-2xs">
              <div className="text-[11px] text-amber-950 dark:text-amber-300 font-bold">
                Cần thêm <span className="text-amber-700 dark:text-amber-400 font-extrabold">{nextRankInfo.pointsNeeded.toLocaleString()}</span> XP
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-center gap-1 font-jp-sans">
                <span>để thăng hạng:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{nextRankInfo.nextTier.name}</span>
                {nextRankMeta && (
                  <span className="w-3.5 h-3.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-300 text-[9px] font-jp-serif font-bold inline-flex items-center justify-center">
                    {nextRankMeta.kanji}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-bold px-3.5 py-1.5 rounded-xl text-center border border-emerald-200 dark:border-emerald-800">
              <span className="font-jp-serif font-extrabold mr-1">極</span> Bậc tối cao
            </div>
          )}
        </div>
      </div>
    )}

    {leaderboard.length >= 3 && (
      <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-4 pb-2 max-w-2xl mx-auto items-end">
        <div className="bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center">
          <div className="w-8 h-8 rounded-full bg-slate-200/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-jp-serif font-black text-sm flex items-center justify-center mb-1.5 shadow-2xs">
            弐
          </div>
          <img
            src={leaderboard[1].avatarUrl}
            alt={leaderboard[1].fullName}
            className="w-12 h-12 rounded-2xl object-cover bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 shadow-xs mb-1.5"
          />
          <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate w-full">{leaderboard[1].fullName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 justify-center mt-0.5">
            <span className="w-3.5 h-3.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 text-[9px] font-jp-serif font-bold inline-flex items-center justify-center">
              {getRankMeta(leaderboard[1].rankTier.id).kanji}
            </span>
            <span className="truncate">{leaderboard[1].rankTier.name}</span>
          </div>
          <div className="mt-2 text-xs font-black text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
            <span>
              {leaderboardMode === 'weekly'
                ? `${leaderboard[1].weeklyXp.toLocaleString()} XP`
                : `${leaderboard[1].totalXp.toLocaleString()} XP`}
            </span>
          </div>
        </div>

        <div className="bg-gradient-to-b from-amber-50/90 to-yellow-50/40 dark:from-amber-950/40 dark:to-yellow-950/20 border-2 border-amber-300 dark:border-amber-600/60 rounded-3xl p-4 sm:p-5 text-center flex flex-col items-center shadow-md shadow-amber-500/10 -translate-y-2">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-300 to-yellow-400 text-amber-950 font-jp-serif font-black text-base flex items-center justify-center mb-1.5 shadow-xs border border-amber-400">
            壱
          </div>
          <div className="relative mb-1.5">
            <img
              src={leaderboard[0].avatarUrl}
              alt={leaderboard[0].fullName}
              className="w-16 h-16 rounded-2xl object-cover bg-white dark:bg-slate-800 border-2 border-amber-400 shadow-sm"
            />
            <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-amber-400 text-amber-950 flex items-center justify-center shadow-xs">
              <Crown className="w-3.5 h-3.5 fill-amber-950" />
            </div>
          </div>
          <div className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate w-full">{leaderboard[0].fullName}</div>
          <div className="text-xs text-amber-800 dark:text-amber-400 font-bold flex items-center gap-1 justify-center mt-0.5">
            <span className="w-3.5 h-3.5 rounded-full bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-300 text-[9px] font-jp-serif font-bold inline-flex items-center justify-center">
              {getRankMeta(leaderboard[0].rankTier.id).kanji}
            </span>
            <span className="truncate">{leaderboard[0].rankTier.name}</span>
          </div>
          <div className="mt-2 text-xs sm:text-sm font-black text-amber-950 bg-amber-300/90 px-3 py-0.5 rounded-full shadow-xs flex items-center gap-1 border border-amber-400/60">
            <Zap className="w-3.5 h-3.5 text-amber-900 fill-amber-900" />
            <span>
              {leaderboardMode === 'weekly'
                ? `${leaderboard[0].weeklyXp.toLocaleString()} XP`
                : `${leaderboard[0].totalXp.toLocaleString()} XP`}
            </span>
          </div>
        </div>

        <div className="bg-amber-50/30 dark:bg-slate-900/40 border border-amber-200/70 dark:border-amber-900/40 rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center">
          <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 font-jp-serif font-black text-sm flex items-center justify-center mb-1.5 shadow-2xs">
            参
          </div>
          <img
            src={leaderboard[2].avatarUrl}
            alt={leaderboard[2].fullName}
            className="w-12 h-12 rounded-2xl object-cover bg-white dark:bg-slate-800 border-2 border-amber-300/80 dark:border-amber-800 shadow-xs mb-1.5"
          />
          <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate w-full">{leaderboard[2].fullName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 justify-center mt-0.5">
            <span className="w-3.5 h-3.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 text-[9px] font-jp-serif font-bold inline-flex items-center justify-center">
              {getRankMeta(leaderboard[2].rankTier.id).kanji}
            </span>
            <span className="truncate">{leaderboard[2].rankTier.name}</span>
          </div>
          <div className="mt-2 text-xs font-black text-amber-900 dark:text-amber-400 bg-white dark:bg-slate-800 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800 flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
            <span>
              {leaderboardMode === 'weekly'
                ? `${leaderboard[2].weeklyXp.toLocaleString()} XP`
                : `${leaderboard[2].totalXp.toLocaleString()} XP`}
            </span>
          </div>
        </div>
      </div>
    )}

    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900/90">
      {loadingLeaderboard ? (
        <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-sm">
          Đang tải bảng xếp hạng từ Firestore...
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-sm">
          Chưa có học viên nào tham gia bảng xếp hạng.
        </div>
      ) : (
        visibleRows.map(item => {
          const isCurrentUser = user && (item.id === user.id || item.email.toLowerCase() === user.email.toLowerCase());
          const rankMeta = getRankMeta(item.rankTier.id);

          return (
            <div
              key={item.id}
              className={`flex items-center justify-between p-3 sm:p-4 transition-colors ${
                isCurrentUser
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-l-4 border-l-emerald-600'
                  : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <div className="w-9 text-center font-jp-serif font-black text-sm shrink-0">
                  {item.position === 1 ? (
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-400 text-amber-950 text-xs font-bold shadow-2xs">壱</span>
                  ) : item.position === 2 ? (
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 text-xs font-bold shadow-2xs">弐</span>
                  ) : item.position === 3 ? (
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-xs font-bold shadow-2xs">参</span>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 font-mono text-xs">{item.position}位</span>
                  )}
                </div>

                <img
                  src={item.avatarUrl}
                  alt={item.fullName}
                  className="w-10 h-10 rounded-xl object-cover bg-emerald-50 dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white text-sm truncate flex items-center gap-2">
                    <span>{item.fullName}</span>
                    {isCurrentUser && (
                      <span className="text-[10px] bg-emerald-700 text-white font-extrabold px-1.5 py-0.2 rounded-md">
                        Bạn
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 px-2 py-0.2 rounded-full">
                      <span className="font-jp-serif font-bold text-[10px]">{rankMeta.kanji}</span>
                      <span>{item.rankTier.name}</span>
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                      <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <span>{item.currentStreak} ngày</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-black text-emerald-800 dark:text-emerald-400 text-sm sm:text-base flex items-center justify-end gap-1 font-mono">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  <span>
                    {leaderboardMode === 'weekly'
                      ? item.weeklyXp.toLocaleString()
                      : item.totalXp.toLocaleString()}
                  </span>
                  <span className="text-xs font-normal text-slate-400">
                    {leaderboardMode === 'weekly' ? 'XP tuần' : 'XP'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                  {leaderboardMode === 'weekly'
                    ? `Tổng ${item.totalXp.toLocaleString()} XP`
                    : `Tuần này: ${item.weeklyXp.toLocaleString()} XP`}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>

    {leaderboard.length > 5 && (
      <div className="text-center">
        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-400 cursor-pointer"
        >
          {expanded ? 'Thu gọn Top 5' : `Xem thêm Top ${Math.min(10, leaderboard.length)}`}
        </button>
      </div>
    )}
  </div>
  );
};

import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { User } from '../types/auth';
import { UserNavTab } from '../components/UserNavbar';
import { progressService, UserRoadmapProgress } from '../services/progressService';
import { rankingService } from '../services/rankingService';
import { kizunaService } from '../services/kizunaService';
import { getLocalDateString } from '../services/authService';
import { useSrsRound } from '../services/srsRoundHistory';
import type { SrsRoundSummary } from '../services/srsRoundHistory';
import { OfflineReviewPanel } from '../components/roadmap/OfflineReviewPanel';
import { SavedCardsReviewSection } from '../components/home/SavedCardsReviewSection';
import { HomeLeaderboardSection } from './home/HomeLeaderboardSection';
import { HomeDailyQuestModals } from './home/HomeDailyQuestModals';
import { getRoadmapAccess, placementService } from '../services/placementService';
import type { Milestone, Stage } from '../types/kizuna';
import {
  dailyQuestService,
  DailyQuestBundle,
  DailyQuestItem,
  DAILY_BONUS_POINTS,
  DAILY_BONUS_XP,
  MAX_STREAK_FREEZES,
  STREAK_FREEZE_COST,
  getCurrentIsoWeekKey,
  getDaysRemainingInWeek
} from '../services/dailyQuestService';
import { UserProgressData } from '../types/progress';
import { RankTier, UserLeaderboardItem, LeaderboardMode } from '../types/ranking';
import { STAGES_CATALOG, MILESTONES_CATALOG } from '../data/roadmapCatalog';
import { 
  Flame, Award, BookOpen, ArrowRight, Trophy, Sparkles, 
  Target, Crown, Languages, FileText, Zap, CheckCircle2,
  Shield, Gift, X, Check, AlertCircle
} from 'lucide-react';

interface HomePageProps {
  user: User | null;
  isOffline?: boolean;
  onOpenOfflineReview?: (milestone: Milestone, review?: SrsRoundSummary) => void;
  onNavigate: (tab: UserNavTab) => void;
  onOpenAuth?: () => void;
  onOpenPlacement?: () => void;
}

// Bảng ánh xạ danh xưng và ấn triện chữ Hán phong cách Nhật Bản cho từng bậc Rank
const RANK_KANJI_MAP: Record<string, { kanji: string; titleJp: string; accentColor: string; bgTone: string }> = {
  tier_tan_binh: { kanji: '初', titleJp: '入門・初心', accentColor: '#059669', bgTone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  tier_tap_su: { kanji: '修', titleJp: '修練・基礎', accentColor: '#0d9488', bgTone: 'bg-teal-50 text-teal-800 border-teal-200' },
  tier_giao_tiep: { kanji: '通', titleJp: '会話・実践', accentColor: '#0284c7', bgTone: 'bg-sky-50 text-sky-800 border-sky-200' },
  tier_cong_so: { kanji: '職', titleJp: '職場・実務', accentColor: '#d97706', bgTone: 'bg-amber-50 text-amber-900 border-amber-200' },
  tier_chuyen_nghiep: { kanji: '達', titleJp: '達人・熟達', accentColor: '#6366f1', bgTone: 'bg-indigo-50 text-indigo-900 border-indigo-200' },
  tier_ban_xu: { kanji: '極', titleJp: '極致・師範', accentColor: '#7c3aed', bgTone: 'bg-purple-50 text-purple-900 border-purple-200' },
};

function getRankMeta(tierId?: string) {
  if (tierId && RANK_KANJI_MAP[tierId]) {
    return RANK_KANJI_MAP[tierId];
  }
  return { kanji: '初', titleJp: '入門・初心', accentColor: '#059669', bgTone: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
}

export const HomePage: React.FC<HomePageProps> = ({ user, isOffline = false, onOpenOfflineReview, onNavigate, onOpenAuth, onOpenPlacement }) => {
  const lastSrsRound = useSrsRound(user?.id);
  // Tiến độ học tập thực tế từ Firestore
  const [userProgress, setUserProgress] = useState<UserProgressData | null>(null);
  const [roadmapProgress, setRoadmapProgress] = useState<UserRoadmapProgress | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [reviewCatalog, setReviewCatalog] = useState<{ userId: string; stages: Stage[]; milestones: Milestone[] }>();
  const [hasPlacementResult, setHasPlacementResult] = useState(false);

  useEffect(() => {
    const userId = user?.id;
    if (!userId || !onOpenOfflineReview) return;
    let cancelled = false;
    void Promise.all([
      kizunaService.getStages(), kizunaService.getMilestones(), placementService.checkUserPlacementStatus(userId),
      progressService.getUserRoadmapProgress(userId)
    ]).then(([stages, milestones, placement, progress]) => {
      if (cancelled) return;
      if (placement) setHasPlacementResult(true);
      const activeMilestones = milestones.filter(lesson => lesson.isActive !== false && lesson.active !== false);
      const access = getRoadmapAccess(stages, activeMilestones, progress?.completedMilestones ?? [], placement);
      setReviewCatalog({ userId, stages, milestones: activeMilestones.filter(lesson =>
        access.unlockedMilestoneIds.has(lesson.id) && (!lesson.milestone_type || lesson.milestone_type === 'LESSON')
      ) });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id, onOpenOfflineReview]);

  // Tải tiến độ lộ trình chi tiết
  useEffect(() => {
    if (!user?.id) return;
    progressService.getUserRoadmapProgress(user.id).then(r => setRoadmapProgress(r));
  }, [user?.id]);

  // Dữ liệu bảng xếp hạng và mốc rank từ Firestore
  const [rankTiers, setRankTiers] = useState<RankTier[]>([]);
  const [leaderboard, setLeaderboard] = useState<UserLeaderboardItem[]>([]);
  const [leaderboardMode, setLeaderboardMode] = useState<LeaderboardMode>('weekly');
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);

  // Dữ liệu Nhiệm Vụ Ngày (đọc đồng bộ cache trong ngày để hiển thị tức thì, không nháy loading)
  const [dailyQuestBundle, setDailyQuestBundle] = useState<DailyQuestBundle | null>(() =>
    user?.id ? dailyQuestService.getCachedDailyQuestsSync(user.id) : null
  );
  const [activeDailyQuest, setActiveDailyQuest] = useState<DailyQuestItem | null>(null);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(null);
  const [questSubmitting, setQuestSubmitting] = useState(false);
  const [questResultModal, setQuestResultModal] = useState<{
    quest: DailyQuestItem;
    isCorrect: boolean;
    selectedIndex: number;
    pointsAwarded: number;
    xpAwarded: number;
    bonusJustAwarded: boolean;
    remainingCount: number;
  } | null>(null);
  const [shieldNotice, setShieldNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [buyingShield, setBuyingShield] = useState(false);
  const [shieldModalOpen, setShieldModalOpen] = useState(false);

  // Số liệu tổng thể tài nguyên ứng dụng
  const [catalogStats, setCatalogStats] = useState({
    vocabCount: 13096,
    grammarCount: 605,
    kanjiCount: 2216,
    examsCount: 105
  });

  // Tải tiến độ học tập thực tế của user từ Firestore
  useEffect(() => {
    async function loadProgress() {
      if (!user?.id) {
        setUserProgress(null);
        setLoadingProgress(false);
        return;
      }
      setLoadingProgress(true);
      try {
        const prog = await progressService.getUserProgress(user.id);
        setUserProgress(prog);
      } catch (e) {
        console.warn('Lỗi tải tiến độ:', e);
      } finally {
        setLoadingProgress(false);
      }
    }
    loadProgress();
  }, [user?.id]);

  const rankTiersRef = useRef(rankTiers);
  rankTiersRef.current = rankTiers;

  // Tải bảng xếp hạng và mốc rank từ Firestore
  const loadLeaderboardData = useCallback(async (mode: LeaderboardMode) => {
    setLoadingLeaderboard(true);
    try {
      const tiers = rankTiersRef.current.length > 0 ? rankTiersRef.current : await rankingService.getRankTiers();
      if (rankTiersRef.current.length === 0) setRankTiers(tiers);
      const lb = await rankingService.getLearnerLeaderboard(tiers, mode);
      setLeaderboard(lb);
    } catch (e) {
      console.warn('Lỗi tải bảng xếp hạng:', e);
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboardData(leaderboardMode);
  }, [leaderboardMode, loadLeaderboardData]);

  const dailyQuestContextRef = useRef<{
    user: User | null;
    userProgress: typeof userProgress;
    stageTitleClean: string;
    milestoneTitleClean: string;
    completedCount: number;
  } | null>(null);

  // Nạp hoặc sinh 3 Nhiệm Vụ Ngày (chỉ tạo tối đa 1 lần mỗi ngày; chỉ hiển thị khi đã sẵn sàng)
  useEffect(() => {
    if (!user?.id) {
      setDailyQuestBundle(null);
      return;
    }
    const today = getLocalDateString(new Date());
    const cachedToday = dailyQuestService.getCachedDailyQuestsSync(user.id);
    if (cachedToday && cachedToday.date === today) {
      setDailyQuestBundle(cachedToday);
      return;
    }
    if (loadingProgress) return;

    const ctx = dailyQuestContextRef.current;
    if (!ctx?.user) return;
    let cancelled = false;
    dailyQuestService
      .getOrGenerateDailyQuests(
        ctx.user,
        ctx.userProgress,
        ctx.stageTitleClean,
        ctx.milestoneTitleClean,
        ctx.completedCount
      )
      .then(bundle => {
        if (!cancelled) setDailyQuestBundle(bundle);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, loadingProgress]);

  // Tải số liệu tài nguyên ứng dụng
  useEffect(() => {
    async function loadStats() {
      try {
        const stats = await kizunaService.getAppCatalogStats();
        setCatalogStats(stats);
      } catch (e) {
        console.warn('Lỗi tải catalog stats:', e);
      }
    }
    loadStats();
  }, []);

  // Tính bậc rank hiện tại và mốc thăng hạng tiếp theo hoàn toàn theo Kinh nghiệm (XP)
  const userTotalXp = user?.totalXp ?? 0;
  const currentWeekKey = getCurrentIsoWeekKey(new Date());
  const daysRemainingInWeek = getDaysRemainingInWeek(new Date());
  const userWeeklyXp =
    user?.weeklyXpWeek === currentWeekKey
      ? (user?.weeklyXp ?? 0)
      : user?.weeklyPointsWeek === currentWeekKey
      ? (user?.weeklyActivePoints ?? 0) * 2
      : 0;
  const currentRank = rankingService.calculateRank(userTotalXp, rankTiers);
  const currentRankMeta = getRankMeta(currentRank.id);
  const nextRankInfo = rankingService.getNextRankTier(userTotalXp, rankTiers);
  const nextRankMeta = nextRankInfo.nextTier ? getRankMeta(nextRankInfo.nextTier.id) : null;

  const handleOpenDailyQuest = (quest: DailyQuestItem) => {
    setQuestResultModal(null);
    setActiveDailyQuest(quest);
    setSelectedOptionIdx(null);
    setQuestSubmitting(false);
  };

  const handleSubmitDailyQuestAnswer = async () => {
    if (!activeDailyQuest || selectedOptionIdx === null || !dailyQuestBundle || !user?.id) return;
    if (questSubmitting || activeDailyQuest.completed || activeDailyQuest.failed) return;

    setQuestSubmitting(true);
    const chosenIdx = selectedOptionIdx;
    const isCorrect = chosenIdx === activeDailyQuest.correctIndex;

    try {
      if (isCorrect) {
        const res = await dailyQuestService.completeDailyQuest(
          user.id,
          dailyQuestBundle,
          activeDailyQuest.id,
          chosenIdx
        );
        setDailyQuestBundle(res.updatedBundle);
        const updatedItem = res.updatedBundle.quests.find(q => q.id === activeDailyQuest.id) || {
          ...activeDailyQuest,
          completed: true,
          selectedOptionIndex: chosenIdx
        };
        const remainingCount = res.updatedBundle.quests.filter(q => !q.completed && !q.failed).length;
        setActiveDailyQuest(null);
        setQuestResultModal({
          quest: updatedItem,
          isCorrect: true,
          selectedIndex: chosenIdx,
          pointsAwarded: res.pointsAwarded,
          xpAwarded: res.xpAwarded,
          bonusJustAwarded: res.bonusJustAwarded,
          remainingCount
        });
        loadLeaderboardData(leaderboardMode);
      } else {
        const updatedBundle = await dailyQuestService.failDailyQuest(
          user.id,
          dailyQuestBundle,
          activeDailyQuest.id,
          chosenIdx
        );
        setDailyQuestBundle(updatedBundle);
        const updatedItem = updatedBundle.quests.find(q => q.id === activeDailyQuest.id) || {
          ...activeDailyQuest,
          failed: true,
          selectedOptionIndex: chosenIdx
        };
        const remainingCount = updatedBundle.quests.filter(q => !q.completed && !q.failed).length;
        setActiveDailyQuest(null);
        setQuestResultModal({
          quest: updatedItem,
          isCorrect: false,
          selectedIndex: chosenIdx,
          pointsAwarded: 0,
          xpAwarded: 0,
          bonusJustAwarded: false,
          remainingCount
        });
      }
    } finally {
      setQuestSubmitting(false);
    }
  };

  const handleBuyStreakFreeze = async () => {
    if (!user?.id || buyingShield) return;
    setBuyingShield(true);
    setShieldNotice(null);
    try {
      const res = await dailyQuestService.buyStreakFreeze(user.id);
      setShieldNotice({ ok: res.ok, text: res.message });
      setTimeout(() => setShieldNotice(null), 5000);
    } finally {
      setBuyingShield(false);
    }
  };

  // Vị trí của user trên bảng xếp hạng (chỉ tính role user)
  const userRankIndex = leaderboard.findIndex(
    item => item.id === user?.id || (user?.email && item.email.toLowerCase() === user.email.toLowerCase())
  );
  const userPosition = userRankIndex >= 0 ? userRankIndex + 1 : null;

  // Tính toán chính xác vị trí bài học trên Lộ Trình (Cấp độ N mấy, Chặng mấy, Bài mấy)
  const currentRoadmapTarget = useMemo(() => {
    const completed = roadmapProgress?.completedMilestones || [];
    const userLvl = (user?.level && ['N5', 'N4', 'N3', 'N2', 'N1'].includes(user.level)) ? user.level : 'N5';

    const levelStages = STAGES_CATALOG
      .filter(s => (s.jlptLevel || (s as any).jlpt_level || 'N5').toUpperCase() === userLvl.toUpperCase())
      .sort((a, b) => ((a.orderIndex ?? (a as any).order_index ?? 0) - (b.orderIndex ?? (b as any).order_index ?? 0)));
    const levelStageIds = levelStages.map(s => s.id);
    const levelMilestones = MILESTONES_CATALOG
      .filter(m => levelStageIds.includes(m.stageId || (m as any).stage_id))
      .sort((a, b) => ((a.orderIndex ?? (a as any).order_index ?? 0) - (b.orderIndex ?? (b as any).order_index ?? 0)));

    const nextMilestone = levelMilestones.find(m => !completed.includes(m.id)) || levelMilestones[0];
    const currentStage = levelStages.find(s => s.id === (nextMilestone?.stageId || (nextMilestone as any)?.stage_id)) || levelStages[0];

    const stageMilestones = levelMilestones.filter(m => (m.stageId || (m as any).stage_id) === currentStage?.id);
    const completedInStage = stageMilestones.filter(m => completed.includes(m.id)).length;
    const stagePercent = stageMilestones.length > 0 ? Math.round((completedInStage / stageMilestones.length) * 100) : 0;

    const completedInLevel = levelMilestones.filter(m => completed.includes(m.id)).length;
    const levelPercent = levelMilestones.length > 0 ? Math.round((completedInLevel / levelMilestones.length) * 100) : 0;

    const cleanTitle = (currentStage?.title || '')
      .replace(/^\[N\d\]\s*/i, '')
      .replace(/^Chặng\s*\d+\s*[—–-]\s*/i, '')
      .trim();

    const cleanMilestoneTitle = (nextMilestone?.title || '')
      .replace(/^\[N\d\]\s*/i, '')
      .replace(/^Bài\s*\d+\s*[:—–-]\s*/i, '')
      .trim();

    return {
      level: userLvl,
      stage: currentStage,
      stageTitleClean: cleanTitle,
      milestone: nextMilestone,
      milestoneTitleClean: cleanMilestoneTitle,
      completedInStage,
      totalInStage: stageMilestones.length || 5,
      stagePercent,
      completedInLevel,
      totalInLevel: levelMilestones.length || 30,
      levelPercent,
      hasStarted: completed.length > 0
    };
  }, [roadmapProgress, user?.level]);

  dailyQuestContextRef.current = {
    user,
    userProgress,
    stageTitleClean: currentRoadmapTarget.stageTitleClean,
    milestoneTitleClean: currentRoadmapTarget.milestoneTitleClean,
    completedCount: roadmapProgress?.completedMilestones?.length || 0
  };

  // Kiểm tra user đã thực sự có tiến trình học tập trên Firestore chưa
  const hasStarted = Boolean(
    userProgress && (
      userProgress.vocabLearned > 0 ||
      userProgress.kanjiLearned > 0 ||
      userProgress.grammarLearned > 0 ||
      userProgress.examsCompleted > 0 ||
      userProgress.currentMilestoneId ||
      currentRoadmapTarget.hasStarted
    )
  );

  const remainingDailyQuests = useMemo(
    () => (dailyQuestBundle ? dailyQuestBundle.quests.filter(q => !q.completed && !q.failed) : []),
    [dailyQuestBundle]
  );

  return (
    <div className="max-w-5xl mx-auto space-y-7">
      <style>{`
        @keyframes dailyQuestReveal {
          0% {
            opacity: 0;
            transform: translateY(-10px) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-daily-quest-in {
          animation: dailyQuestReveal 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
      
      {/* =========================================================================
          1. BANNER CHÀO MỪNG - WA-MODERN (HOA VĂN SEIGAIHA, TRIỆN HANKO, PHONG CÁCH NHẬT)
          ========================================================================= */}
      <div 
        className="rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-emerald-950/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden bg-seigaiha-dark"
        style={{
          background: 'linear-gradient(135deg, #052e25 0%, #064e3b 45%, #0f5140 100%)',
        }}
      >
        {/* Họa tiết mờ thư pháp kanji 絆 làm watermark góc phải */}
        <div 
          className="absolute right-4 -bottom-6 text-white/[0.04] font-jp-serif text-[180px] sm:text-[220px] font-black select-none pointer-events-none leading-none z-0"
          aria-hidden="true"
        >
          絆
        </div>

        <div className="space-y-3 max-w-xl relative z-10">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Triện đỏ Hanko Nhật Bản */}
            <span className="hanko-seal px-2.5 py-0.5 text-xs tracking-wider bg-rose-950/40 border-rose-400/90 text-rose-300">
              絆 KIZUNA
            </span>

            {/* Lời chào học viên */}
            <span className="bg-white/15 backdrop-blur-xs px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border border-white/10">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{user ? `Xin chào, ${user.fullName || user.username}` : 'Chào mừng bạn đến với KIZUNA'}</span>
            </span>

            {/* Bậc Rank chuẩn phong cách Nhật */}
            <span className="bg-amber-400/95 text-amber-950 px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 shadow-xs">
              <span className="w-4 h-4 rounded-full bg-amber-950 text-amber-300 font-jp-serif font-black text-[10px] flex items-center justify-center">
                {currentRankMeta.kanji}
              </span>
              <span>Bậc: {currentRank.name}</span>
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-snug">
              Học Tiếng Nhật KIZUNA
            </h1>
            <p className="text-emerald-200 text-xs sm:text-sm mt-1 font-medium">
              Giao tiếp thực chiến & Luyện thi JLPT
            </p>
          </div>
        </div>

        {!user ? (
          <button
            onClick={onOpenAuth}
            className="w-full md:w-auto px-6 py-3 rounded-2xl bg-white text-emerald-900 font-bold text-sm shadow-md hover:bg-emerald-50 active:scale-98 transition-all cursor-pointer whitespace-nowrap relative z-10 flex items-center justify-center gap-2 group"
          >
            <span>Đăng nhập để lưu tiến độ</span>
            <ArrowRight className="w-4 h-4 text-emerald-700 group-hover:translate-x-0.5 transition-transform" />
          </button>
        ) : (
          <div className="flex items-center gap-2.5 sm:gap-3 w-full md:w-auto justify-start relative z-10 flex-wrap sm:flex-nowrap">
            {/* Thẻ Chuỗi chuyên cần (nhấp để mở hộp đổi Khiên Bảo Vệ Streak) */}
            <button
              type="button"
              onClick={() => setShieldModalOpen(true)}
              title="Nhấn để xem và đổi Khiên Bảo Vệ Streak"
              className="flex-1 min-w-[112px] bg-white/15 hover:bg-white/25 backdrop-blur-xs px-3.5 py-2.5 rounded-2xl text-center border border-white/20 shadow-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-center gap-1.5 text-xl sm:text-2xl font-black text-amber-300">
                <Flame className="w-5 h-5 text-amber-400 fill-amber-400" />
                <span>{user.currentStreak || 0}</span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold bg-sky-500/30 border border-sky-300/40 text-sky-100 px-1.5 py-0.5 rounded-full">
                  <Shield className="w-3 h-3 text-sky-200" />
                  {user.streakFreezes || 0}/{MAX_STREAK_FREEZES}
                </span>
              </div>
              <div className="text-[11px] text-emerald-100 font-medium mt-0.5">Chuỗi • Đổi khiên</div>
            </button>

            {/* Thẻ Ví Điểm Năng Động (Active Points) */}
            <div className="flex-1 min-w-[105px] bg-white/15 backdrop-blur-xs px-3.5 py-2.5 rounded-2xl text-center border border-white/20 shadow-xs">
              <div className="flex items-center justify-center gap-1.5 text-xl sm:text-2xl font-black text-emerald-200">
                <Zap className="w-5 h-5 text-emerald-300 fill-emerald-300" />
                <span>{user.activePoints || 0}</span>
              </div>
              <div className="text-[11px] text-emerald-100 font-medium mt-0.5">Điểm Năng Động</div>
            </div>

            {/* Thẻ Kinh Nghiệm Tích Lũy (XP) */}
            <div className="flex-1 min-w-[105px] bg-white/15 backdrop-blur-xs px-3.5 py-2.5 rounded-2xl text-center border border-white/20 shadow-xs">
              <div className="flex items-center justify-center gap-1.5 text-xl sm:text-2xl font-black text-indigo-200">
                <Award className="w-5 h-5 text-indigo-300" />
                <span>{(user.totalXp || 0).toLocaleString()}</span>
              </div>
              <div className="text-[11px] text-emerald-100 font-medium mt-0.5">Kinh Nghiệm XP</div>
            </div>
          </div>
        )}
      </div>

      {user && onOpenOfflineReview && reviewCatalog?.userId === user.id && (
        <OfflineReviewPanel key={user.id} userId={user.id} visible={isOffline}
          lessons={reviewCatalog.milestones} stages={reviewCatalog.stages} onOpenLesson={onOpenOfflineReview} />
      )}

      {user && !user.placementCompleted && !user.placementVerified && !hasPlacementResult && onOpenPlacement && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900 dark:bg-slate-900 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Xếp lớp JLPT</p>
            <h2 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">Tìm điểm bắt đầu phù hợp</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Làm bài trắc nghiệm thích ứng để mở khóa lộ trình theo kết quả.</p>
          </div>
          <button type="button" onClick={onOpenPlacement} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700">
            <Sparkles size={16} /> Làm bài test xếp lớp
          </button>
        </section>
      )}

      {/* =========================================================================
          2. HÀNH ĐỘNG CHÍNH HÔM NAY (2 CỘT: LỘ TRÌNH + THẺ ĐÃ LƯU & CHƯA THUỘC)
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className={`${user ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-emerald-100 dark:border-slate-800 shadow-sm relative overflow-hidden bg-seigaiha-light transition-colors flex flex-col justify-between gap-4`}>
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 relative z-10">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  JLPT {currentRoadmapTarget.level}
                </span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  Chặng {currentRoadmapTarget.stage?.orderIndex || 1} • {currentRoadmapTarget.stage?.range || 'Bài học'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                {currentRoadmapTarget.stageTitleClean || 'Lộ trình tiếng Nhật thực chiến'}
              </h2>
              <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mt-1">
                <span className="font-bold text-emerald-700 dark:text-emerald-400">Đang học: </span>
                <span>
                  {currentRoadmapTarget.milestone?.nejUnit
                    ? `${currentRoadmapTarget.milestone.nejUnit} — ${currentRoadmapTarget.milestoneTitleClean || currentRoadmapTarget.milestone.title}`
                    : (currentRoadmapTarget.milestoneTitleClean || currentRoadmapTarget.milestone?.title || 'Bắt đầu học')}
                </span>
              </div>
            </div>

            <button
              onClick={() => onNavigate('roadmap')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer whitespace-nowrap self-start flex items-center justify-center gap-2 group shrink-0"
            >
              <span>{currentRoadmapTarget.hasStarted || lastSrsRound ? 'Tiếp tục học' : 'Bắt đầu học'}</span>
              <ArrowRight className="w-4 h-4 text-emerald-200 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          <div className="space-y-2.5 relative z-10">
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-800">
              <div className="flex justify-between items-center text-xs font-bold mb-2 flex-wrap gap-1">
                <span className="text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Chặng {currentRoadmapTarget.stage?.orderIndex || 1}: {currentRoadmapTarget.completedInStage}/{currentRoadmapTarget.totalInStage} bài ({currentRoadmapTarget.stagePercent}%)</span>
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-extrabold font-mono text-[11px]">
                  {currentRoadmapTarget.completedInLevel}/{currentRoadmapTarget.totalInLevel} mốc {currentRoadmapTarget.level}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-600 to-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${currentRoadmapTarget.stagePercent}%` }}
                />
              </div>
            </div>

            {lastSrsRound && (
              <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                  Ôn gần nhất: {lastSrsRound.lessonTitle}
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                  {lastSrsRound.mastered}/{lastSrsRound.total} thuộc
                </span>
              </div>
            )}
          </div>
        </div>

        {user && (
          <div className="lg:col-span-5">
            <SavedCardsReviewSection userId={user.id} />
          </div>
        )}
      </div>

      {/* =========================================================================
          3. NHIỆM VỤ NGÀY (Chỉ hiển thị khi còn thử thách chưa làm; xong 3/3 sẽ ẩn)
          ========================================================================= */}
      {user && dailyQuestBundle && remainingDailyQuests.length > 0 && (
        <div className="animate-daily-quest-in bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-emerald-100 dark:border-slate-800 shadow-sm space-y-4 transition-colors">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="hanko-seal px-2 py-0.5 text-[10px]">挑</span>
                <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  Nhiệm vụ ngày • {dailyQuestBundle.level}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Thử Thách Hằng Ngày ({remainingDailyQuests.length}/3)
              </h2>
            </div>

            <div className="px-3.5 py-1.5 rounded-xl border bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70 flex items-center gap-2 self-start md:self-auto text-xs font-bold text-amber-900 dark:text-amber-300">
              <Gift className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Đúng 3/3: +{DAILY_BONUS_POINTS} pts & +{DAILY_BONUS_XP} XP</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {remainingDailyQuests.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl p-3.5 border flex flex-col justify-between gap-2.5 transition-all bg-slate-50/70 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {q.categoryLabel}
                    </span>
                    <span className="text-[10px] font-bold text-rose-600 dark:text-rose-300">
                      {q.difficultyLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                    {q.title}
                  </h3>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    +{q.pointsReward} pts • +{q.xpReward} XP
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenDailyQuest(q)}
                    className="py-1.5 px-3 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer bg-emerald-700 hover:bg-emerald-800 text-white"
                  >
                    <span>Làm</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          4. KHO HỌC TẬP & GÓC LUYỆN TẬP THÔNG MINH (GỘP 1 LƯỚI GỌN)
          ========================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div
          onClick={() => onNavigate('vocab')}
          className="bg-white dark:bg-slate-900 hover:bg-emerald-50/40 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 rounded-2xl p-3.5 cursor-pointer transition-all group shadow-2xs"
        >
          <div className="flex justify-between items-center mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-800 dark:text-emerald-300 font-jp-serif font-black text-sm">
              語
            </div>
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Từ vựng</div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">
            {userProgress?.vocabLearned || 0}{' '}
            <span className="text-[10px] font-medium text-slate-400">/ {catalogStats.vocabCount.toLocaleString()}</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('kanji')}
          className="bg-white dark:bg-slate-900 hover:bg-indigo-50/40 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 rounded-2xl p-3.5 cursor-pointer transition-all group shadow-2xs"
        >
          <div className="flex justify-between items-center mb-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-800 dark:text-indigo-300 font-jp-serif font-black text-sm">
              漢
            </div>
            <Languages className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Chữ Hán</div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">
            {userProgress?.kanjiLearned || 0}{' '}
            <span className="text-[10px] font-medium text-slate-400">/ {catalogStats.kanjiCount.toLocaleString()}</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('grammar')}
          className="bg-white dark:bg-slate-900 hover:bg-teal-50/40 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-teal-400 rounded-2xl p-3.5 cursor-pointer transition-all group shadow-2xs"
        >
          <div className="flex justify-between items-center mb-2">
            <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-800 dark:text-teal-300 font-jp-serif font-black text-sm">
              文
            </div>
            <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Ngữ pháp</div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">
            {userProgress?.grammarLearned || 0}{' '}
            <span className="text-[10px] font-medium text-slate-400">/ {catalogStats.grammarCount.toLocaleString()}</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('exam')}
          className="bg-white dark:bg-slate-900 hover:bg-amber-50/40 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-amber-400 rounded-2xl p-3.5 cursor-pointer transition-all group shadow-2xs"
        >
          <div className="flex justify-between items-center mb-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-900 dark:text-amber-300 font-jp-serif font-black text-sm">
              試
            </div>
            <Target className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Đề thi JLPT</div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">
            {userProgress?.examsCompleted || 0}{' '}
            <span className="text-[10px] font-medium text-slate-400">/ {catalogStats.examsCount.toLocaleString()}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('lab')}
          className="col-span-2 md:col-span-2 lg:col-span-1 text-left rounded-2xl bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/40 dark:to-slate-900 border border-rose-200 dark:border-rose-900/70 hover:border-rose-400 p-3.5 cursor-pointer transition-all shadow-2xs flex flex-col justify-between"
        >
          <div className="flex justify-between items-center mb-2">
            <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-rose-700 dark:text-rose-300 leading-tight">Góc Luyện Tập</div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">5 bài thực hành</div>
          </div>
        </button>
      </div>

      {/* Modal đổi Khiên Bảo Vệ Streak (mở từ thẻ Chuỗi trong Hero Banner) */}
      {user && shieldModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Khiên Bảo Vệ Streak"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Khiên Bảo Vệ Streak
                  </h3>
                  <p className="text-xs font-bold text-sky-700 dark:text-sky-300">
                    Đang có: {user.streakFreezes || 0}/{MAX_STREAK_FREEZES} khiên • Ví: {user.activePoints || 0} pts
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp đổi khiên"
                onClick={() => setShieldModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Hệ thống tự động tiêu 1 khiên để giữ nguyên chuỗi ngày học nếu bạn lỡ nghỉ 1 ngày. Đổi bằng Điểm năng động (không trừ XP).
            </p>

            {shieldNotice && (
              <div className={`p-3 rounded-xl text-xs font-bold border flex items-center gap-2 ${
                shieldNotice.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              }`}>
                {shieldNotice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{shieldNotice.text}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShieldModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleBuyStreakFreeze}
                disabled={buyingShield || (user.streakFreezes || 0) >= MAX_STREAK_FREEZES || (user.activePoints || 0) < STREAK_FREEZE_COST}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>
                  {(user.streakFreezes || 0) >= MAX_STREAK_FREEZES
                    ? 'Đã tối đa (2/2)'
                    : `Đổi 1 Khiên (${STREAK_FREEZE_COST} pts)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      <HomeLeaderboardSection
        user={user}
        leaderboard={leaderboard}
        leaderboardMode={leaderboardMode}
        loadingLeaderboard={loadingLeaderboard}
        currentWeekKey={currentWeekKey}
        daysRemainingInWeek={daysRemainingInWeek}
        userWeeklyXp={userWeeklyXp}
        userTotalXp={userTotalXp}
        userPosition={userPosition}
        currentRank={currentRank}
        currentRankMeta={currentRankMeta}
        nextRankInfo={nextRankInfo}
        nextRankMeta={nextRankMeta}
        getRankMeta={getRankMeta}
        onChangeMode={setLeaderboardMode}
      />

      <HomeDailyQuestModals
        activeDailyQuest={activeDailyQuest}
        selectedOptionIdx={selectedOptionIdx}
        questSubmitting={questSubmitting}
        questResultModal={questResultModal}
        onCloseQuest={() => setActiveDailyQuest(null)}
        onSelectOption={setSelectedOptionIdx}
        onSubmitAnswer={handleSubmitDailyQuestAnswer}
        onCloseResult={() => setQuestResultModal(null)}
      />

    </div>
  );
};

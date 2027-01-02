import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AdminForbidden403 } from '../exception/AdminForbidden403';
import { useAdminData } from '../hooks/useAdminData';
import { AdminUser, Stage, Milestone, VocabularyItem, AiEvaluationAudit, JlptExam } from '../types/adminTypes';
import { adminService } from '../services/adminService';
import { UserInspectorDrawer } from '../components/UserInspectorDrawer';
import { CreateUserModal } from '../components/CreateUserModal';
import { StageEditorModal } from '../components/StageEditorModal';
import { MilestoneManagerDrawer } from '../components/MilestoneManagerDrawer';
import { ContentEditorModal, ContentKind } from '../components/ContentEditorModal';
import { ExamDetailModal } from '../components/ExamDetailModal';
import { ExamDocxImportModal } from '../components/ExamDocxImportModal';
import { AiGovernancePanel } from '../components/AiGovernancePanel';
import { BulkCsvImportModal, BulkCsvKind } from '../components/BulkCsvImportModal';
import { OperationsSettingsPanel } from '../components/OperationsSettingsPanel';

import {
  ADMIN_MENU_ITEMS,
  AdminMobileDrawer,
  AdminDesktopSidebar,
  AdminMobileBottomNav
} from '../components/dashboard/DashboardNavigation';
import { AdminHeader } from '../components/dashboard/DashboardHeader';
import { OverviewSection } from '../components/dashboard/OverviewSection';
import { UsersSection } from '../components/dashboard/UsersSection';
import { StagesSection } from '../components/dashboard/StagesSection';
import { MilestonesSection } from '../components/dashboard/MilestonesSection';
import { VocabularySection } from '../components/dashboard/VocabularySection';
import { GrammarSection } from '../components/dashboard/GrammarSection';
import { ExamsSection } from '../components/dashboard/ExamsSection';
import { KanjiSection } from '../components/dashboard/KanjiSection';
import { ReportsSection } from '../components/dashboard/ReportsSection';
import { NotificationsSection } from '../components/dashboard/NotificationsSection';
import { CommunityArenaSection } from '../components/CommunityArenaSection';
import { PracticeLabAdminSection } from '../components/PracticeLabAdminSection';
import { PracticeHubAdminSection } from '../components/practice/PracticeHubAdminSection';

export type { BentoBoxProps } from '../components/dashboard/BentoBox';

export interface AdminDashboardPageProps {
  user: { fullName?: string; username?: string; role?: string } | null;
  onGoHome?: () => void;
  onSwitchToAdmin?: () => void;
  onLoginDifferent?: () => void;
  onLogout?: () => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  user,
  onGoHome,
  onSwitchToAdmin,
  onLoginDifferent,
  onLogout
}) => {
  const {
    stats, setStats, users, setUsers, audits, setAudits, stages, setStages, milestones, setMilestones,
    vocabulary, setVocabulary, grammar, setGrammar, kanji, setKanji, exams, setExams, analytics,
    placementMonitor, aiConfig, setAiConfig, anomalies, setAnomalies,
    activityLogs, systemSettings, setSystemSettings, backendStatus,
    loading, reloadAll, refreshGovernanceData
  } = useAdminData();

  const VALID_ADMIN_TABS = useMemo(() => new Set(ADMIN_MENU_ITEMS.map(i => i.id)), []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [reportsSubTab, setReportsSubTab] = useState<'summary' | 'funnel'>(() => {
    if (typeof window !== 'undefined') {
      const fromUrl = new URLSearchParams(window.location.search).get('tab');
      if (fromUrl === 'analytics') return 'funnel';
    }
    return 'summary';
  });
  const [activeMenu, setActiveMenu] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const validIds = new Set(ADMIN_MENU_ITEMS.map(i => i.id));
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('tab');
      if (fromUrl === 'analytics') return 'reports';
      if (fromUrl && validIds.has(fromUrl)) return fromUrl;
      try {
        const fromSession = sessionStorage.getItem('kizuna_admin_active_tab');
        if (fromSession === 'analytics') return 'reports';
        if (fromSession && validIds.has(fromSession)) return fromSession;
      } catch {}
    }
    return 'overview';
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !VALID_ADMIN_TABS.has(activeMenu)) return;
    try {
      sessionStorage.setItem('kizuna_admin_active_tab', activeMenu);
    } catch {}
    const nextSearch = `?tab=${encodeURIComponent(activeMenu)}`;
    if (window.location.pathname === '/admin' && window.location.search !== nextSearch) {
      window.history.replaceState(window.history.state, '', `/admin${nextSearch}`);
    }
  }, [activeMenu, VALID_ADMIN_TABS]);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);

  // States cho Bulk CSV Import Modal
  const [bulkCsvOpen, setBulkCsvOpen] = useState(false);
  const [bulkCsvKind, setBulkCsvKind] = useState<BulkCsvKind>('vocabulary');

  // States cho CRUD Chặng (Stages) & Cột mốc (Milestones)
  const [editingStage, setEditingStage] = useState<Stage | null>(null);
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const [isMilestoneDrawerOpen, setIsMilestoneDrawerOpen] = useState(false);
  const [milestoneStageFilter, setMilestoneStageFilter] = useState<string>('ALL');

  // States cho CRUD Từ vựng, Ngữ pháp, Kanji, Đề thi
  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [contentModalKind, setContentModalKind] = useState<ContentKind>('vocabulary');
  const [editingContentItem, setEditingContentItem] = useState<any | null>(null);
  const [inspectingExam, setInspectingExam] = useState<JlptExam | null>(null);
  const [isExamDocxModalOpen, setIsExamDocxModalOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kizuna_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('kizuna_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('kizuna_theme', 'light');
    }
    window.dispatchEvent(new CustomEvent('kizuna_theme_changed', { detail: { theme: isDark ? 'dark' : 'light' } }));
  }, [isDark]);

  const contentStats = useMemo(() => [
    { name: 'Đề thi', value: exams.length },
    { name: 'Chặng học', value: stages.length },
    { name: 'Cột mốc', value: milestones.length },
    { name: 'Từ vựng', value: vocabulary.length },
    { name: 'Ngữ pháp', value: grammar.length },
    { name: 'Kanji', value: kanji.length },
  ], [exams.length, stages.length, milestones.length, vocabulary.length, grammar.length, kanji.length]);

  if (!user || user.role !== 'ROLE_ADMIN') {
    return (
      <AdminForbidden403
        userRole={user?.role}
        userName={user?.fullName || user?.username}
        onGoHome={onGoHome}
        onLogout={onLogout}
      />
    );
  }

  const handleUserUpdated = (updated: AdminUser) => {
    setUsers(prev => {
      const next = prev.map(u => (u.id === updated.id ? { ...u, ...updated } : u));
      if (stats) {
        setStats({
          ...stats,
          totalAdmins: next.filter(u => u.role === 'ROLE_ADMIN').length,
          totalLearners: next.filter(u => u.role !== 'ROLE_ADMIN').length,
        });
      }
      return next;
    });
    setSelectedUser(prev => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
  };

  const handleUserDeleted = (userId: string) => {
    setUsers(prev => {
      const next = prev.filter(u => u.id !== userId);
      if (stats) {
        setStats({
          ...stats,
          totalAdmins: next.filter(u => u.role === 'ROLE_ADMIN').length,
          totalLearners: next.filter(u => u.role !== 'ROLE_ADMIN').length,
        });
      }
      return next;
    });
    setSelectedUser(null);
  };

  const handleUserCreated = (newUser: AdminUser) => {
    setUsers(prev => {
      const next = [newUser, ...prev];
      if (stats) {
        setStats({
          ...stats,
          totalAdmins: next.filter(u => u.role === 'ROLE_ADMIN').length,
          totalLearners: next.filter(u => u.role !== 'ROLE_ADMIN').length,
        });
      }
      return next;
    });
  };

  const handleAuditResolved = (resolved: AiEvaluationAudit) => {
    setAudits(prev => {
      const next = prev.map(a => (a.id === resolved.id ? { ...a, ...resolved } : a));
      setStats(s =>
        s ? { ...s, pendingAiAudits: next.filter(x => (x.status || 'PENDING').toUpperCase() === 'PENDING').length } : s
      );
      return next;
    });
    void refreshGovernanceData();
  };

  const handleStageSaved = (saved: Stage, isNew: boolean) => {
    setStages(prev => {
      const next = isNew ? [...prev, saved] : prev.map(s => (s.id === saved.id ? saved : s));
      return next.sort((a, b) => (Number(a.orderIndex ?? a.order_index ?? 0) - Number(b.orderIndex ?? b.order_index ?? 0)));
    });
  };

  const handleStageDeleted = (stageId: string) => {
    setStages(prev => prev.filter(s => s.id !== stageId));
  };

  const handleMilestoneSaved = (saved: Milestone, isNew: boolean) => {
    setMilestones(prev => {
      const next = isNew ? [...prev, saved] : prev.map(m => (m.id === saved.id ? { ...m, ...saved } : m));
      return next.sort((a, b) => (Number(a.orderIndex ?? a.order_index ?? 0) - Number(b.orderIndex ?? b.order_index ?? 0)));
    });
    setEditingMilestone(prev => (prev && prev.id === saved.id ? { ...prev, ...saved } : prev));
  };

  const handleMilestoneDeleted = (milestoneId: string) => {
    setMilestones(prev => prev.filter(m => m.id !== milestoneId));
    setEditingMilestone(null);
  };

  const handleToggleMilestoneActive = async (m: Milestone) => {
    const currentActive = m.isActive !== false && m.active !== false;
    const nextActive = !currentActive;
    // Optimistic UI update
    setMilestones(prev => prev.map(item => (item.id === m.id ? { ...item, isActive: nextActive, active: nextActive } : item)));
    const ok = await adminService.toggleMilestoneStatus(m.id, nextActive);
    if (!ok) {
      setMilestones(prev => prev.map(item => (item.id === m.id ? { ...item, isActive: currentActive, active: currentActive } : item)));
    }
  };

  const openContentModal = (kind: ContentKind, item: any | null = null) => {
    setContentModalKind(kind);
    setEditingContentItem(item);
    setContentModalOpen(true);
  };

  const handleContentSaved = (kind: ContentKind, savedItem: any, isNew: boolean) => {
    if (kind === 'vocabulary') {
      setVocabulary(prev => (isNew ? [savedItem, ...prev] : prev.map(v => (v.id === savedItem.id ? { ...v, ...savedItem } : v))));
    } else if (kind === 'grammar') {
      setGrammar(prev => (isNew ? [savedItem, ...prev] : prev.map(g => (g.id === savedItem.id ? { ...g, ...savedItem } : g))));
    } else if (kind === 'kanji') {
      setKanji(prev => (isNew ? [savedItem, ...prev] : prev.map(k => (k.id === savedItem.id ? { ...k, ...savedItem } : k))));
    } else if (kind === 'exam') {
      setExams(prev => (isNew ? [savedItem, ...prev] : prev.map(e => (e.id === savedItem.id ? { ...e, ...savedItem } : e))));
    }
  };

  const handleContentDeleted = (kind: ContentKind, id: string) => {
    if (kind === 'vocabulary') {
      setVocabulary(prev => prev.filter(v => v.id !== id));
    } else if (kind === 'grammar') {
      setGrammar(prev => prev.filter(g => g.id !== id));
    } else if (kind === 'kanji') {
      setKanji(prev => prev.filter(k => k.id !== id));
    } else if (kind === 'exam') {
      setExams(prev => prev.filter(e => e.id !== id));
    }
  };

  const openBulkCsv = (kind: BulkCsvKind) => {
    setBulkCsvKind(kind);
    setBulkCsvOpen(true);
  };

  return (
    <div className={`flex h-screen w-full overflow-hidden font-sans transition-colors duration-300 ${isDark ? 'dark bg-slate-950' : 'bg-[#f8fafc] kanji-paper-bg'}`}>
      {/* BACKGROUND EFFECTS (Soft Matcha / Teal ambient glow) */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-400/10 dark:bg-emerald-900/15 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-teal-400/10 dark:bg-teal-900/15 blur-[120px]" />
      </div>

      {/* MOBILE DRAWER BACKDROP & OFF-CANVAS SIDEBAR */}
      <AdminMobileDrawer
        isOpen={isMobileMenuOpen}
        activeMenu={activeMenu}
        onSelectMenu={id => {
          if (id === 'analytics') {
            setReportsSubTab('funnel');
            setActiveMenu('reports');
          } else {
            if (id === 'reports') setReportsSubTab('summary');
            setActiveMenu(id);
          }
        }}
        onClose={() => setIsMobileMenuOpen(false)}
        onLogout={onLogout}
      />

      {/* DESKTOP SIDEBAR */}
      <AdminDesktopSidebar
        isSidebarOpen={isSidebarOpen}
        activeMenu={activeMenu}
        onSelectMenu={id => {
          if (id === 'analytics') {
            setReportsSubTab('funnel');
            setActiveMenu('reports');
          } else {
            if (id === 'reports') setReportsSubTab('summary');
            setActiveMenu(id);
          }
        }}
        onLogout={onLogout}
      />

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0 z-10 relative overflow-hidden">
        {/* TOP HEADER */}
        <AdminHeader
          activeMenu={activeMenu}
          isSidebarOpen={isSidebarOpen}
          isDark={isDark}
          user={user}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onToggleDark={() => setIsDark(!isDark)}
        />

        {/* SCROLLABLE PAGE CONTENT (extra bottom padding on mobile for sticky bottom nav) */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-6 md:px-8 pt-4 sm:pt-6 pb-24 lg:pb-12 w-full min-w-0">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-10 h-10 border-4 border-slate-200 dark:border-slate-800 border-t-red-500 rounded-full" />
            </div>
          ) : (
            <div className="max-w-7xl mx-auto w-full min-w-0">
              <AnimatePresence mode="wait">
                <motion.div key={activeMenu} initial={{ opacity: 0, filter: 'blur(10px)', scale: 0.98 }} animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }} exit={{ opacity: 0, filter: 'blur(10px)', scale: 0.98 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
                  {activeMenu === 'overview' && (
                    <OverviewSection
                      user={user}
                      backendStatus={backendStatus}
                      systemSettings={systemSettings}
                      stats={stats}
                      users={users}
                      audits={audits}
                      stages={stages}
                      milestones={milestones}
                      placementMonitor={placementMonitor}
                      aiConfig={aiConfig}
                      anomalies={anomalies}
                      contentStats={contentStats}
                      onNavigate={setActiveMenu}
                      onSelectUser={setSelectedUser}
                      onUserUpdated={handleUserUpdated}
                      onAnomaliesChange={setAnomalies}
                      onRefreshGovernance={refreshGovernanceData}
                    />
                  )}
                  {activeMenu === 'arena' && <CommunityArenaSection milestones={milestones} stages={stages} />}
                  {activeMenu === 'lab-content' && <PracticeLabAdminSection />}
                  {activeMenu === 'practice-data' && <PracticeHubAdminSection />}
                  {activeMenu === 'reports' && (
                    <ReportsSection
                      users={users}
                      contentStats={contentStats}
                      analytics={analytics}
                      stages={stages}
                      milestones={milestones}
                      initialSubTab={reportsSubTab}
                      onEditMilestone={m => {
                        setEditingMilestone(m);
                        setIsMilestoneDrawerOpen(true);
                      }}
                      onOpenContentModal={openContentModal}
                    />
                  )}
                  {activeMenu === 'users' && (
                    <UsersSection
                      users={users}
                      onSelectUser={setSelectedUser}
                      onOpenCreateUser={() => setIsCreateUserOpen(true)}
                    />
                  )}
                  {activeMenu === 'audits' && (
                    <AiGovernancePanel
                      monitor={placementMonitor}
                      audits={audits}
                      aiConfig={aiConfig}
                      milestones={milestones}
                      onRefresh={() => refreshGovernanceData()}
                      onAuditResolved={handleAuditResolved}
                      onConfigUpdated={updated => {
                        setAiConfig(updated);
                        if (typeof updated.senseiEnabled === 'boolean') {
                          setSystemSettings(prev => (prev ? { ...prev, aiSenseiEnabled: updated.senseiEnabled } : prev));
                        }
                      }}
                    />
                  )}
                  {activeMenu === 'stages' && (
                    <StagesSection
                      stages={stages}
                      milestones={milestones}
                      onAddStage={() => {
                        setEditingStage(null);
                        setIsStageModalOpen(true);
                      }}
                      onEditStage={stage => {
                        setEditingStage(stage);
                        setIsStageModalOpen(true);
                      }}
                      onViewStageMilestones={stageId => {
                        setMilestoneStageFilter(stageId);
                        setActiveMenu('milestones');
                      }}
                    />
                  )}
                  {activeMenu === 'milestones' && (
                    <MilestonesSection
                      stages={stages}
                      milestones={milestones}
                      stageFilter={milestoneStageFilter}
                      onStageFilterChange={setMilestoneStageFilter}
                      onAddMilestone={() => {
                        setEditingMilestone(null);
                        setIsMilestoneDrawerOpen(true);
                      }}
                      onEditMilestone={m => {
                        setEditingMilestone(m);
                        setIsMilestoneDrawerOpen(true);
                      }}
                      onToggleActive={handleToggleMilestoneActive}
                    />
                  )}
                  {activeMenu === 'vocabulary' && (
                    <VocabularySection
                      vocabulary={vocabulary}
                      onOpenContentModal={item => openContentModal('vocabulary', item)}
                      onOpenBulkCsv={() => openBulkCsv('vocabulary')}
                    />
                  )}
                  {activeMenu === 'grammar' && (
                    <GrammarSection
                      grammar={grammar}
                      onOpenContentModal={item => openContentModal('grammar', item)}
                      onOpenBulkCsv={() => openBulkCsv('grammar')}
                    />
                  )}
                  {activeMenu === 'kanji' && (
                    <KanjiSection
                      kanji={kanji}
                      onOpenContentModal={item => openContentModal('kanji', item)}
                      onOpenBulkCsv={() => openBulkCsv('kanji')}
                    />
                  )}
                  {activeMenu === 'exams' && (
                    <ExamsSection
                      exams={exams}
                      onOpenContentModal={item => openContentModal('exam', item)}
                      onInspectExam={examItem => setInspectingExam(examItem)}
                      onOpenDocxImport={() => setIsExamDocxModalOpen(true)}
                    />
                  )}
                  {activeMenu === 'notifications' && (
                    <NotificationsSection
                      users={users}
                      onActivityChanged={() => refreshGovernanceData()}
                    />
                  )}
                  {activeMenu === 'operations' && (
                    <OperationsSettingsPanel
                      settings={systemSettings}
                      activityLogs={activityLogs}
                      curriculumSnapshot={{ stages, milestones, vocabulary, grammar, kanji, exams }}
                      onSettingsUpdated={next => {
                        setSystemSettings(next);
                        setAiConfig(prev => (prev ? { ...prev, senseiEnabled: next.aiSenseiEnabled } : prev));
                      }}
                      onRefreshLogs={() => refreshGovernanceData()}
                      onSeedRestored={() => reloadAll()}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </main>

        {/* MOBILE-FIRST STICKY BOTTOM NAVIGATION BAR (< lg) */}
        <AdminMobileBottomNav
          activeMenu={activeMenu}
          pendingAiAudits={stats?.pendingAiAudits || 0}
          onSelectMenu={setActiveMenu}
          onOpenMenu={() => setIsMobileMenuOpen(true)}
        />
      </div>

      {/* DRAWER QUẢN TRỊ CHI TIẾT USER, RBAC, ANTI-CHEAT & HỒ SƠ HỌC TẬP */}
      <UserInspectorDrawer
        user={selectedUser}
        onClose={() => setSelectedUser(null)}
        onUserUpdated={handleUserUpdated}
        onUserDeleted={handleUserDeleted}
      />

      {/* MODAL TẠO NGƯỜI DÙNG MỚI */}
      <CreateUserModal
        isOpen={isCreateUserOpen}
        onClose={() => setIsCreateUserOpen(false)}
        onUserCreated={handleUserCreated}
      />

      {/* MODAL THÊM / SỬA / XÓA CHẶNG HỌC (STAGES) */}
      <StageEditorModal
        isOpen={isStageModalOpen}
        stage={editingStage}
        nextOrderIndex={stages.length + 1}
        onClose={() => {
          setIsStageModalOpen(false);
          setEditingStage(null);
        }}
        onStageSaved={handleStageSaved}
        onStageDeleted={handleStageDeleted}
      />

      {/* DRAWER QUẢN TRỊ CỘT MỐC: CRUD, BẬT/TẮT, CÂN BẰNG GAMEPLAY, WHITELIST & 4 QUESTS */}
      <MilestoneManagerDrawer
        isOpen={isMilestoneDrawerOpen}
        milestone={editingMilestone}
        stages={stages}
        allMilestones={milestones}
        cachedVocab={vocabulary}
        cachedKanji={kanji}
        cachedGrammar={grammar}
        onClose={() => {
          setIsMilestoneDrawerOpen(false);
          setEditingMilestone(null);
        }}
        onMilestoneSaved={handleMilestoneSaved}
        onMilestoneDeleted={handleMilestoneDeleted}
        onWhitelistVocabAdded={(newVocab: VocabularyItem) => {
          setVocabulary(prev => [newVocab, ...prev]);
        }}
      />

      {/* MODAL THÊM / SỬA / XÓA KHO HỌC LIỆU: TỪ VỰNG, NGỮ PHÁP, KANJI, ĐỀ THI */}
      <ContentEditorModal
        isOpen={contentModalOpen}
        kind={contentModalKind}
        item={editingContentItem}
        milestones={milestones}
        onClose={() => {
          setContentModalOpen(false);
          setEditingContentItem(null);
        }}
        onSaved={handleContentSaved}
        onDeleted={handleContentDeleted}
      />

      {/* MODAL XEM BÀI LÀM & CHỈNH SỬA TRỰC TIẾP ĐỀ THI JLPT */}
      <ExamDetailModal
        isOpen={Boolean(inspectingExam)}
        exam={inspectingExam}
        onClose={() => setInspectingExam(null)}
        onExamSaved={updatedExam => {
          setExams(prev => prev.map(e => (e.id === updatedExam.id ? { ...e, ...updatedExam } : e)));
          setInspectingExam(prev => (prev && prev.id === updatedExam.id ? { ...prev, ...updatedExam } : prev));
          void refreshGovernanceData();
        }}
        onExamDeleted={deletedId => {
          setExams(prev => prev.filter(e => e.id !== deletedId));
          setStats(prev => (prev ? { ...prev, totalExamsAvailable: Math.max(0, prev.totalExamsAvailable - 1) } : prev));
          setInspectingExam(null);
          void refreshGovernanceData();
        }}
      />

      {/* MODAL TẢI LÊN ĐỀ THI JLPT (.DOCX) + UPLOAD AUDIO MP3 LÊN CATBOX.MOE */}
      <ExamDocxImportModal
        isOpen={isExamDocxModalOpen}
        onClose={() => setIsExamDocxModalOpen(false)}
        onExamCreated={(createdExam, openDetailImmediately) => {
          setExams(prev => [createdExam, ...prev.filter(e => e.id !== createdExam.id)]);
          setStats(prev => (prev ? { ...prev, totalExamsAvailable: prev.totalExamsAvailable + 1 } : prev));
          if (openDetailImmediately) {
            setInspectingExam(createdExam);
          }
          void refreshGovernanceData();
        }}
      />

      {/* MODAL NHẬP HÀNG LOẠT TỪ VỰNG / KANJI QUA CSV */}
      <BulkCsvImportModal
        isOpen={bulkCsvOpen}
        kind={bulkCsvKind}
        onClose={() => setBulkCsvOpen(false)}
        onImported={(kind, importedItems) => {
          if (kind === 'vocabulary') {
            setVocabulary(prev => [...importedItems, ...prev]);
          } else if (kind === 'grammar') {
            setGrammar(prev => [...importedItems, ...prev]);
          } else {
            setKanji(prev => [...importedItems, ...prev]);
          }
          void refreshGovernanceData();
        }}
      />
    </div>
  );
};

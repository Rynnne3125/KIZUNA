import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, Bot, LayoutDashboard, LogOut,
  BookOpen, GraduationCap, FileText,
  Layers, Map, BarChart3, Wrench, Menu, XCircle, Bell, Trophy, Sparkles, Headphones
} from 'lucide-react';

export interface AdminMenuItem {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}

export interface AdminMenuGroup {
  id: string;
  label: string;
  items: AdminMenuItem[];
}

export const ADMIN_MENU_GROUPS: AdminMenuGroup[] = [
  {
    id: 'overview-group',
    label: 'Tổng quan',
    items: [
      { id: 'overview', icon: LayoutDashboard, label: 'Tổng quan' },
      { id: 'reports', icon: BarChart3, label: 'Báo cáo & Phân tích' }
    ]
  },
  {
    id: 'curriculum-group',
    label: 'Nội dung học tập',
    items: [
      { id: 'stages', icon: Map, label: 'Chặng học' },
      { id: 'milestones', icon: Layers, label: 'Cột mốc & Quest' },
      { id: 'vocabulary', icon: BookOpen, label: 'Từ vựng' },
      { id: 'grammar', icon: FileText, label: 'Ngữ pháp' },
      { id: 'kanji', icon: FileText, label: 'Kanji' },
      { id: 'exams', icon: GraduationCap, label: 'Đề thi JLPT' }
    ]
  },
  {
    id: 'practice-group',
    label: 'Thực hành & Cộng đồng',
    items: [
      { id: 'lab-content', icon: Sparkles, label: 'Góc luyện tập' },
      { id: 'arena', icon: Trophy, label: 'Bài tập cộng đồng' },
      { id: 'practice-data', icon: Headphones, label: 'Lịch sử & VOICEVOX' }
    ]
  },
  {
    id: 'system-group',
    label: 'Người dùng & Hệ thống',
    items: [
      { id: 'users', icon: Users, label: 'Người dùng' },
      { id: 'notifications', icon: Bell, label: 'Thông báo Push' },
      { id: 'audits', icon: Bot, label: 'Giám sát AI' },
      { id: 'operations', icon: Wrench, label: 'Vận hành & Hệ thống' }
    ]
  }
];

export const ADMIN_MENU_ITEMS: AdminMenuItem[] = ADMIN_MENU_GROUPS.flatMap(g => g.items);

interface MobileDrawerProps {
  isOpen: boolean;
  activeMenu: string;
  onSelectMenu: (id: string) => void;
  onClose: () => void;
  onLogout?: () => void;
}

export const AdminMobileDrawer: React.FC<MobileDrawerProps> = ({
  isOpen,
  activeMenu,
  onSelectMenu,
  onClose,
  onLogout
}) => (
  <AnimatePresence>
    {isOpen && (
      <>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden"
        />
        <motion.aside
          initial={{ x: '-100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 220 }}
          className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-r border-emerald-100 dark:border-slate-800 z-50 flex flex-col shadow-2xl lg:hidden"
        >
          <div className="h-16 flex items-center justify-between px-5 border-b border-emerald-100/70 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-green-700 flex items-center justify-center text-white font-extrabold text-lg shadow-sm shadow-emerald-600/30">
                絆
              </div>
              <div>
                <span className="font-extrabold text-base text-emerald-950 dark:text-white tracking-tight block leading-tight">
                  KIZUNA OS
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                  Admin Suite
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Đóng menu"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 py-4 px-3 space-y-4 overflow-y-auto">
            {ADMIN_MENU_GROUPS.map(group => (
              <div key={group.id} className="space-y-1">
                <div className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">
                  {group.label}
                </div>
                {group.items.map(item => {
                  const isActive = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onSelectMenu(item.id);
                        onClose();
                      }}
                      className={`w-full flex items-center h-10 px-3.5 rounded-xl font-semibold text-sm transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800/80 hover:text-emerald-700 dark:hover:text-emerald-400'
                      }`}
                    >
                      <item.icon className="w-4 h-4 mr-3 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {onLogout && (
            <div className="p-4 border-t border-emerald-100/70 dark:border-slate-800">
              <button
                onClick={onLogout}
                className="w-full flex items-center h-10 px-3.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 mr-3 shrink-0" />
                <span>Đăng xuất hệ thống</span>
              </button>
            </div>
          )}
        </motion.aside>
      </>
    )}
  </AnimatePresence>
);

interface DesktopSidebarProps {
  isSidebarOpen: boolean;
  activeMenu: string;
  onSelectMenu: (id: string) => void;
  onLogout?: () => void;
}

export const AdminDesktopSidebar: React.FC<DesktopSidebarProps> = ({
  isSidebarOpen,
  activeMenu,
  onSelectMenu,
  onLogout
}) => (
  <motion.aside
    initial={false}
    animate={{ width: isSidebarOpen ? 268 : 78 }}
    className="hidden lg:flex h-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-r border-emerald-100/80 dark:border-slate-800 flex-col relative z-20 shadow-[4px_0_24px_rgba(0,0,0,0.02)]"
  >
    <div className="h-16 flex items-center px-5 border-b border-emerald-100/70 dark:border-slate-800 shrink-0">
      <div className="flex items-center gap-3 overflow-hidden">
        <div className="w-10 h-10 bg-gradient-to-br from-emerald-600 to-green-700 rounded-xl flex items-center justify-center shrink-0 shadow-md shadow-emerald-600/25 text-white font-extrabold text-xl">
          絆
        </div>
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="whitespace-nowrap overflow-hidden">
              <span className="font-extrabold text-lg text-emerald-950 dark:text-white tracking-tight block leading-tight">
                KIZUNA OS
              </span>
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
                Admin Dashboard
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>

    <div className="flex-1 py-2.5 px-3 space-y-2.5 overflow-y-auto">
      {ADMIN_MENU_GROUPS.map((group, gIdx) => (
        <div key={group.id} className="space-y-0.5">
          {isSidebarOpen ? (
            <div className="px-3 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-0.5">
              {group.label}
            </div>
          ) : (
            gIdx > 0 && <div className="mx-2 my-1.5 border-t border-slate-200 dark:border-slate-800" />
          )}

          {group.items.map(item => {
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectMenu(item.id)}
                className={`w-full flex items-center h-9 px-3 rounded-xl transition-all duration-200 group relative overflow-hidden cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-800 dark:hover:text-emerald-300'
                }`}
                title={item.label}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeMenu"
                    className="absolute inset-0 bg-gradient-to-r from-emerald-600 to-green-600 rounded-xl shadow-xs"
                  />
                )}
                <item.icon className={`w-4 h-4 shrink-0 relative z-10 transition-transform duration-200 ${isActive ? '' : 'group-hover:scale-110'}`} />
                <AnimatePresence>
                  {isSidebarOpen && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      className="ml-3 font-semibold text-[13px] whitespace-nowrap relative z-10 truncate"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>
      ))}
    </div>

    {onLogout && (
      <div className="p-2.5 border-t border-emerald-100/70 dark:border-slate-800 shrink-0">
        <button
          onClick={onLogout}
          title="Đăng xuất khỏi hệ thống"
          className="w-full flex items-center h-9 px-3 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 transition-colors group cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0 group-hover:-translate-x-1 transition-transform" />
          <AnimatePresence>
            {isSidebarOpen && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="ml-3 font-semibold text-xs whitespace-nowrap">
                Đăng xuất
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
    )}
  </motion.aside>
);

interface MobileBottomNavProps {
  activeMenu: string;
  pendingAiAudits: number;
  onSelectMenu: (id: string) => void;
  onOpenMenu: () => void;
}

export const AdminMobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeMenu,
  pendingAiAudits,
  onSelectMenu,
  onOpenMenu
}) => (
  <nav
    aria-label="Điều hướng nhanh quản trị"
    className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-emerald-100 dark:border-slate-800 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
  >
    <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
      {[
        { id: 'overview', icon: LayoutDashboard, label: 'Tổng quan' },
        { id: 'users', icon: Users, label: 'Học viên' },
        { id: 'audits', icon: Bot, label: 'Giám sát AI', badge: pendingAiAudits },
        { id: 'milestones', icon: Layers, label: 'Cột mốc' },
        { id: '__menu__', icon: Menu, label: 'Thêm' }
      ].map(tab => {
        const Icon = tab.icon;
        const isTabActive = tab.id !== '__menu__' && activeMenu === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              if (tab.id === '__menu__') {
                onOpenMenu();
              } else {
                onSelectMenu(tab.id);
              }
            }}
            className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors cursor-pointer ${
              isTabActive
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-emerald-600 font-medium'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 truncate max-w-full px-0.5">{tab.label}</span>
            {'badge' in tab && (tab.badge ?? 0) > 0 && (
              <span className="absolute top-1 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  </nav>
);

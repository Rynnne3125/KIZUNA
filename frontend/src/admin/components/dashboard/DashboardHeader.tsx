import React from 'react';
import { motion } from 'framer-motion';
import { Menu, Moon, Sun } from 'lucide-react';
import { ADMIN_MENU_ITEMS } from './DashboardNavigation';

export interface AdminHeaderProps {
  activeMenu: string;
  isSidebarOpen: boolean;
  isDark: boolean;
  user: { fullName?: string; username?: string };
  onOpenMobileMenu: () => void;
  onToggleSidebar: () => void;
  onToggleDark: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  activeMenu,
  isDark,
  user,
  onOpenMobileMenu,
  onToggleSidebar,
  onToggleDark
}) => (
  <header className="h-16 sm:h-20 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border-b border-emerald-100/70 dark:border-slate-800/80 flex items-center justify-between px-3 sm:px-6 lg:px-8 shrink-0 sticky top-0 z-20">
    <div className="flex items-center gap-2 sm:gap-3">
      {/* Mobile menu toggle */}
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={onOpenMobileMenu}
        className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 bg-white dark:bg-slate-800 border border-emerald-100 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-300 shadow-xs cursor-pointer"
        aria-label="Mở menu"
      >
        <Menu className="w-5 h-5" />
      </motion.button>

      {/* Desktop menu toggle */}
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={onToggleSidebar}
        className="hidden lg:flex w-10 h-10 bg-white/80 dark:bg-slate-800 border border-emerald-100 dark:border-slate-700 rounded-xl items-center justify-center text-slate-700 dark:text-slate-300 shadow-xs hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        aria-label="Thu phóng thanh bên"
      >
        <Menu className="w-5 h-5" />
      </motion.button>

      <div className="flex items-center gap-2">
        <h1 className="text-base sm:text-xl font-black text-slate-900 dark:text-white tracking-tight truncate max-w-[200px] sm:max-w-none">
          {ADMIN_MENU_ITEMS.find(m => m.id === activeMenu)?.label || 'Quản trị KIZUNA'}
        </h1>
        <span className="hidden sm:inline-block text-[11px] font-bold text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
          ADMIN
        </span>
      </div>
    </div>

    <div className="flex items-center gap-2 sm:gap-3">
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={onToggleDark}
        className="w-9 h-9 sm:w-10 sm:h-10 bg-white dark:bg-slate-800 border border-emerald-100 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-700 shadow-xs transition-colors cursor-pointer"
        title={isDark ? 'Chế độ sáng' : 'Chế độ tối'}
      >
        {isDark ? <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />}
      </motion.button>

      <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-3 border-l border-emerald-100 dark:border-slate-800">
        <div className="text-right hidden sm:block">
          <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white truncate max-w-[140px]">
            {user.fullName || user.username || 'Admin'}
          </div>
          <div className="text-[10px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Quản trị viên
          </div>
        </div>
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-green-700 text-white flex items-center justify-center font-bold text-sm sm:text-base shadow-sm shadow-emerald-600/30 border border-emerald-200 dark:border-emerald-800 shrink-0">
          {(user.fullName || user.username || 'A').charAt(0).toUpperCase()}
        </div>
      </div>
    </div>
  </header>
);

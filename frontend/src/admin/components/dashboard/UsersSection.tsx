import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Settings, UserPlus, Flame, Zap } from 'lucide-react';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/admin/components/ui/table';
import { Badge } from '@/admin/components/ui/badge';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { AdminUser } from '../../types/adminTypes';
import { BentoBox } from './BentoBox';

export interface UsersSectionProps {
  users: AdminUser[];
  onSelectUser: (user: AdminUser) => void;
  onOpenCreateUser: () => void;
}

export const UsersSection: React.FC<UsersSectionProps> = ({
  users,
  onSelectUser,
  onOpenCreateUser
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'ROLE_ADMIN' | 'ROLE_USER'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'BANNED'>('ALL');

  const filteredUsers = users.filter(u => {
    const matchesSearch =
      (u.fullName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.username || '').toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRole =
      roleFilter === 'ALL' ||
      (roleFilter === 'ROLE_ADMIN' ? u.role === 'ROLE_ADMIN' : u.role !== 'ROLE_ADMIN');

    const isUserBanned = u.status === 'BANNED' || u.enabled === false;
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'BANNED' ? isUserBanned : !isUserBanned);

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <BentoBox colSpan="col-span-12">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-5 sm:mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white">Quản lý người dùng</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Quản lý danh sách học viên ({filteredUsers.length}/{users.length}), phân quyền RBAC, chống gian lận và hồ sơ học tập.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          <div className="relative col-span-2 sm:flex-none">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Tìm tên, email..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-9 w-full sm:w-[220px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>

          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value as 'ALL' | 'ROLE_ADMIN' | 'ROLE_USER')}
            className="h-10 px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 w-full sm:w-auto"
          >
            <option value="ALL">Mọi vai trò</option>
            <option value="ROLE_USER">Học viên</option>
            <option value="ROLE_ADMIN">Quản trị</option>
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'BANNED')}
            className="h-10 px-2.5 sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 w-full sm:w-auto"
          >
            <option value="ALL">Mọi trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="BANNED">Đang bị khóa</option>
          </select>

          <Button
            onClick={onOpenCreateUser}
            className="col-span-2 sm:col-span-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs shadow-emerald-600/20 cursor-pointer h-10"
          >
            <UserPlus className="w-4 h-4 mr-1.5" />
            Thêm người dùng
          </Button>
        </div>
      </div>

      {/* MOBILE-FIRST CARD LIST (< md) */}
      <div className="block md:hidden space-y-3">
        {filteredUsers.map(u => {
          const isBanned = u.status === 'BANNED' || u.enabled === false;
          return (
            <div
              key={u.id}
              onClick={() => onSelectUser(u)}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 active:scale-[0.99] transition-all cursor-pointer space-y-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
                    {(u.fullName || u.username || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {u.fullName || u.username || 'Người dùng ẩn danh'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {u.email || 'Không có email'}
                    </div>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`shrink-0 text-[10px] ${
                    u.role === 'ROLE_ADMIN'
                      ? 'border-red-200 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                      : 'border-slate-200 bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                >
                  {u.role === 'ROLE_ADMIN' ? 'ADMIN' : 'USER'}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">{u.level || 'Tân binh'}</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-600 dark:text-slate-300">{(u.totalXp || 0).toLocaleString()} XP</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-orange-600">
                    <Flame className="w-3.5 h-3.5" /> {u.currentStreak || 0}d
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-emerald-600">
                    <Zap className="w-3.5 h-3.5" /> {(u.activePoints || 0).toLocaleString()} AP
                  </span>
                </div>
                <span className={`inline-flex items-center gap-1 font-bold ${!isBanned ? 'text-emerald-600' : 'text-rose-600'}`}>
                  <span className={`w-2 h-2 rounded-full ${!isBanned ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                  {!isBanned ? 'Hoạt động' : 'Bị khóa'}
                </span>
              </div>
            </div>
          );
        })}
        {filteredUsers.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
            Không tìm thấy người dùng nào phù hợp bộ lọc
          </div>
        )}
      </div>

      {/* DESKTOP TABLE (>= md) */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
        <Table className="min-w-[700px]">
          <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
            <TableRow className="border-slate-100 dark:border-slate-800">
              <TableHead className="py-4 pl-6 text-slate-500 dark:text-slate-400">Hồ sơ người dùng</TableHead>
              <TableHead className="text-slate-500 dark:text-slate-400">Vai trò</TableHead>
              <TableHead className="text-slate-500 dark:text-slate-400">Trình độ & XP</TableHead>
              <TableHead className="text-slate-500 dark:text-slate-400">Streak & Điểm AP</TableHead>
              <TableHead className="text-slate-500 dark:text-slate-400">Trạng thái</TableHead>
              <TableHead className="text-right pr-6 text-slate-500 dark:text-slate-400">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence>
              {filteredUsers.map((u) => {
                const isBanned = u.status === 'BANNED' || u.enabled === false;
                return (
                  <motion.tr
                    key={u.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    onClick={() => onSelectUser(u)}
                    className="border-slate-100 dark:border-slate-800 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <TableCell className="py-4 pl-6">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-400 to-rose-600 text-white flex items-center justify-center font-bold shadow-md shadow-red-500/20">
                          {(u.fullName || u.username || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{u.fullName || u.username || 'Người dùng ẩn danh'}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{u.email || 'Không có email'}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={u.role === 'ROLE_ADMIN' ? 'border-red-200 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400 dark:border-red-900' : 'border-slate-200 bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}>
                        {u.role === 'ROLE_ADMIN' ? 'ROLE_ADMIN' : 'ROLE_USER'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-900 dark:text-white">{u.level || 'Tân binh'}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{(u.totalXp || 0).toLocaleString()} XP</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                          <Flame className="w-3.5 h-3.5" /> {u.currentStreak || 0} ngày
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <Zap className="w-3.5 h-3.5" /> {(u.activePoints || 0).toLocaleString()} AP
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${!isBanned ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-rose-500'}`}></span>
                        <span className={`text-sm font-medium ${!isBanned ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {!isBanned ? 'Hoạt động' : 'Bị khóa'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right pr-6" onClick={e => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onSelectUser(u)}
                        className="text-slate-600 dark:text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg cursor-pointer"
                        title="Mở bảng Quản trị & Hồ sơ học tập"
                      >
                        <Settings className="w-4 h-4 mr-1.5" />
                        Quản lý
                      </Button>
                    </TableCell>
                  </motion.tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                    Không tìm thấy người dùng nào phù hợp bộ lọc
                  </TableCell>
                </TableRow>
              )}
            </AnimatePresence>
          </TableBody>
        </Table>
      </div>
    </BentoBox>
  );
};

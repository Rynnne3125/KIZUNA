import React, { useState } from 'react';
import { AdminRole, AdminUser } from '../types/adminTypes';
import { adminService } from '../services/adminService';
import { validateEmail, validateFullName } from '../../user/utils/authValidation';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { Label } from '@/admin/components/ui/label';
import { X, UserPlus, AlertCircle } from 'lucide-react';

interface CreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserCreated: (newUser: AdminUser) => void;
}

export const CreateUserModal: React.FC<CreateUserModalProps> = ({
  isOpen,
  onClose,
  onUserCreated
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('ROLE_USER');
  const [level, setLevel] = useState('Tân binh');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const fullNameCheck = validateFullName(fullName);

  const generateRandomPassword = () => {
    const randomPart = Math.random().toString(36).slice(2, 8);
    setPassword(`Kz@${randomPart}9`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setError('Vui lòng nhập đầy đủ họ tên, email và mật khẩu khởi tạo.');
      return;
    }

    const nameCheck = validateFullName(fullName);
    if (!nameCheck.isValid) {
      setError(nameCheck.error || 'Họ và tên không đúng định dạng (không nhập email hay số điện thoại).');
      return;
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) {
      setError(emailCheck.error || 'Địa chỉ email không đúng định dạng.');
      return;
    }

    if (password.trim().length < 6) {
      setError('Mật khẩu khởi tạo cần có ít nhất 6 ký tự.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await adminService.createUser({
        fullName: nameCheck.normalized || fullName.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
        role,
        level
      });
      onUserCreated(created);
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('ROLE_USER');
      setLevel('Tân binh');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Không thể tạo người dùng mới.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-green-700 text-white flex items-center justify-center shadow-xs shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">Thêm người dùng mới</h3>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">Tạo trực tiếp trên Firestore `users`</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Họ và tên</Label>
            <Input
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Ví dụ: Nguyễn Văn A"
              required
              className={fullName.trim().length > 0 && !fullNameCheck.isValid ? 'border-rose-400 dark:border-rose-600' : ''}
            />
            {fullName.trim().length > 0 && !fullNameCheck.isValid && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">{fullNameCheck.error}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Địa chỉ Email</Label>
            <Input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="hocvien@kizuna.com"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Mật khẩu khởi tạo</Label>
              <button
                type="button"
                onClick={generateRandomPassword}
                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                Tạo ngẫu nhiên
              </button>
            </div>
            <Input
              type="text"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu hoặc bấm Tạo ngẫu nhiên"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Phân quyền (Role)</Label>
              <select
                value={role}
                onChange={e => setRole(e.target.value as AdminRole)}
                className="w-full h-10 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="ROLE_USER">ROLE_USER</option>
                <option value="ROLE_ADMIN">ROLE_ADMIN</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Trình độ ban đầu</Label>
              <select
                value={level}
                onChange={e => setLevel(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="Tân binh">Tân binh</option>
                <option value="N5">JLPT N5</option>
                <option value="N4">JLPT N4</option>
                <option value="N3">JLPT N3</option>
                <option value="N2">JLPT N2</option>
                <option value="N1">JLPT N1</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="w-full sm:w-auto h-10 cursor-pointer">
              Hủy
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto h-10 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs shadow-emerald-600/20">
              {saving ? 'Đang tạo...' : 'Tạo tài khoản'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

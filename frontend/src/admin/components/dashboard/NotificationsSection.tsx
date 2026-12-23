import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Clock,
  Repeat,
  Users,
  UserPlus,
  Search,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  Pause,
  Trash2,
  Sparkles,
  Link2
} from 'lucide-react';
import type {
  AdminUser,
  NotificationCampaign,
  NotificationDeliveryType,
  NotificationAudienceType
} from '../../types/adminTypes';
import { adminService } from '../../services/adminService';
import { BentoBox } from './BentoBox';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { Badge } from '@/admin/components/ui/badge';

export interface NotificationsSectionProps {
  users: AdminUser[];
  onActivityChanged?: () => void;
}

const QUICK_TEMPLATES = [
  {
    label: 'Nhắc giữ Streak',
    title: 'Đừng để đứt chuỗi học tiếng Nhật hôm nay!',
    message: 'Chỉ cần 5 phút ôn tập thẻ SRS trên KIZUNA để giữ vững chuỗi Streak và cộng điểm năng động nhé.',
    url: '/roadmap'
  },
  {
    label: 'Đề thi JLPT mới',
    title: 'Kho đề thi JLPT vừa cập nhật đề mới',
    message: 'Vào phòng thi thử JLPT để kiểm tra tốc độ làm bài và xem lời giải chi tiết ngay hôm nay.',
    url: '/exams'
  },
  {
    label: 'Ôn tập giờ vàng',
    title: 'Đến giờ học tiếng Nhật rồi!',
    message: 'Hôm nay bạn có các từ vựng và mẫu ngữ pháp đến hạn ôn tập SRS. Mở KIZUNA học ngay nhé!',
    url: '/roadmap'
  }
];

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  SENT: { label: 'Đã gửi (FCM)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800' },
  SIMULATED: { label: 'Đã gửi trong ứng dụng', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800' },
  SCHEDULED: { label: 'Đang hẹn giờ', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800' },
  ACTIVE_DAILY: { label: 'Daily đang chạy', cls: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800' },
  PAUSED: { label: 'Daily tạm dừng', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800' },
  FAILED: { label: 'Gửi thất bại', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' }
};

function defaultScheduledLocalValue(): string {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const NotificationsSection: React.FC<NotificationsSectionProps> = ({ users, onActivityChanged }) => {
  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState<NotificationCampaign[]>([]);

  // Composer form
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [url, setUrl] = useState('/roadmap');
  const [deliveryType, setDeliveryType] = useState<NotificationDeliveryType>('IMMEDIATE');
  const [scheduledLocal, setScheduledLocal] = useState<string>(defaultScheduledLocalValue);
  const [dailyTime, setDailyTime] = useState<string>('20:00');
  const [audienceType, setAudienceType] = useState<NotificationAudienceType>('ALL');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  // Recipient picker search & level filter
  const [userSearch, setUserSearch] = useState('');
  const [userLevelFilter, setUserLevelFilter] = useState('ALL');

  // Action states
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'DAILY' | 'SCHEDULED' | 'IMMEDIATE'>('ALL');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    adminService
      .getNotificationHub()
      .then(res => {
        if (cancelled) return;
        setCampaigns(res.campaigns);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeUsers = useMemo(
    () => users.filter(u => !u.isDeleted && u.status !== 'DELETED'),
    [users]
  );

  const selectedSet = useMemo(() => new Set(selectedUserIds), [selectedUserIds]);

  const selectedUsers = useMemo(
    () => activeUsers.filter(u => selectedSet.has(u.id)),
    [activeUsers, selectedSet]
  );

  const candidateUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return activeUsers.filter(u => {
      const matchLvl =
        userLevelFilter === 'ALL' ||
        String(u.level || '').toUpperCase().includes(userLevelFilter);
      const matchQ =
        !q ||
        String(u.fullName || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.username || '').toLowerCase().includes(q) ||
        String(u.id || '').toLowerCase().includes(q);
      return matchLvl && matchQ;
    });
  }, [activeUsers, userSearch, userLevelFilter]);

  const handleAddRecipient = (userId: string) => {
    setSelectedUserIds(prev => (prev.includes(userId) ? prev : [...prev, userId]));
  };

  const handleRemoveRecipient = (userId: string) => {
    setSelectedUserIds(prev => prev.filter(id => id !== userId));
  };

  const handleAddAllFiltered = () => {
    setSelectedUserIds(prev => {
      const merged = new Set(prev);
      candidateUsers.forEach(u => merged.add(u.id));
      return Array.from(merged);
    });
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!title.trim() || !message.trim()) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.' });
      return;
    }
    if (audienceType === 'SELECTED_USERS' && selectedUserIds.length === 0) {
      setFeedback({ type: 'error', text: 'Vui lòng bấm "+ Thêm" ít nhất 1 người dùng vào danh sách nhận.' });
      return;
    }
    let scheduledIso: string | null = null;
    if (deliveryType === 'SCHEDULED') {
      const dt = new Date(scheduledLocal);
      if (Number.isNaN(dt.getTime())) {
        setFeedback({ type: 'error', text: 'Ngày giờ hẹn gửi chưa hợp lệ.' });
        return;
      }
      scheduledIso = dt.toISOString();
    }

    setSubmitting(true);
    try {
      const recipientLabels =
        audienceType === 'SELECTED_USERS'
          ? selectedUsers.map(u => `${u.fullName || u.username || u.id} (${u.email || u.id})`)
          : [];
      const res = await adminService.createNotificationCampaign({
        title: title.trim(),
        message: message.trim(),
        url: url.trim(),
        deliveryType,
        audienceType,
        recipientUserIds: audienceType === 'SELECTED_USERS' ? selectedUserIds : [],
        recipientLabels,
        scheduledAt: scheduledIso,
        dailyTime: deliveryType === 'DAILY' ? dailyTime : null,
        timezone: 'Asia/Ho_Chi_Minh'
      });

      if (res.ok) {
        setCampaigns(prev => [res.campaign, ...prev]);
        setFeedback({
          type: 'success',
          text:
            res.campaign.deliveryNote ||
            (deliveryType === 'IMMEDIATE'
              ? 'Đã gửi thông báo đẩy (FCM) & chuông thông báo ngay lập tức.'
              : deliveryType === 'SCHEDULED'
              ? 'Đã đặt lịch hẹn gửi thông báo thành công.'
              : `Đã kích hoạt thông báo hằng ngày lúc ${dailyTime}.`)
        });
        setTitle('');
        setMessage('');
        onActivityChanged?.();
      } else {
        setFeedback({ type: 'error', text: ('error' in res && res.error) || 'Không thể gửi thông báo.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleDaily = async (c: NotificationCampaign) => {
    setBusyId(c.id);
    try {
      const updated = await adminService.toggleNotificationCampaign(c.id, !c.active);
      if (updated) {
        setCampaigns(prev => prev.map(item => (item.id === c.id ? updated : item)));
        onActivityChanged?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleTriggerNow = async (c: NotificationCampaign) => {
    setBusyId(c.id);
    setFeedback(null);
    try {
      const updated = await adminService.triggerNotificationNow(c.id);
      if (updated) {
        setCampaigns(prev => prev.map(item => (item.id === c.id ? updated : item)));
        setFeedback({ type: 'success', text: updated.deliveryNote || `Đã gửi thử "${c.title}".` });
        onActivityChanged?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (c: NotificationCampaign) => {
    if (!window.confirm(`Hủy & xóa chiến dịch thông báo "${c.title}"?`)) return;
    setBusyId(c.id);
    try {
      const ok = await adminService.deleteNotificationCampaign(c.id);
      if (ok) {
        setCampaigns(prev => prev.filter(item => item.id !== c.id));
        onActivityChanged?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const filteredCampaigns = useMemo(
    () =>
      historyFilter === 'ALL'
        ? campaigns
        : campaigns.filter(c => c.deliveryType === historyFilter),
    [campaigns, historyFilter]
  );

  return (
    <div className="col-span-12 space-y-5">
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center justify-between gap-3 border shadow-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Đóng thông báo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* MAIN GRID: COMPOSER (LEFT 7) + AUDIENCE & PREVIEW (RIGHT 5) */}
      <form onSubmit={handleSendCampaign} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: NỘI DUNG & CHẾ ĐỘ LỊCH GỬI */}
        <BentoBox colSpan="col-span-12 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-slate-800 dark:text-white">
                1. Soạn nội dung &amp; Chọn kiểu gửi
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap">
                {QUICK_TEMPLATES.map(tpl => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setTitle(tpl.title);
                      setMessage(tpl.message);
                      setUrl(tpl.url);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3 h-3 text-emerald-600" /> {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3 CHẾ ĐỘ GỬI: NGAY LẬP TỨC | HẸN GIỜ | DAILY */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'IMMEDIATE', icon: Send, title: 'Gửi ngay lập tức', desc: 'Đẩy thông báo ngay' },
                  { id: 'SCHEDULED', icon: Clock, title: 'Hẹn giờ gửi', desc: 'Chọn ngày & giờ cụ thể' },
                  { id: 'DAILY', icon: Repeat, title: 'Gửi hằng ngày (Daily)', desc: 'Tự động lặp lại mỗi ngày' }
                ] as const
              ).map(mode => {
                const active = deliveryType === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setDeliveryType(mode.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold text-xs text-slate-900 dark:text-white">
                      <mode.icon className={`w-4 h-4 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                      {mode.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{mode.desc}</div>
                  </button>
                );
              })}
            </div>

            {deliveryType === 'SCHEDULED' && (
              <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-800 space-y-1.5">
                <label className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Thời điểm hẹn gửi (giờ Việt Nam GMT+7) *
                </label>
                <Input
                  type="datetime-local"
                  value={scheduledLocal}
                  onChange={e => setScheduledLocal(e.target.value)}
                  className="rounded-xl bg-white dark:bg-slate-900 text-xs max-w-xs"
                />
              </div>
            )}

            {deliveryType === 'DAILY' && (
              <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/25 border border-teal-200 dark:border-teal-800 space-y-1.5">
                <label className="text-xs font-bold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                  <Repeat className="w-3.5 h-3.5" /> Khung giờ tự động gửi mỗi ngày (GMT+7) *
                </label>
                <div className="flex items-center gap-3 flex-wrap">
                  <Input
                    type="time"
                    value={dailyTime}
                    onChange={e => setDailyTime(e.target.value)}
                    className="rounded-xl bg-white dark:bg-slate-900 text-xs w-36 font-bold"
                  />
                  <span className="text-[11px] text-teal-800 dark:text-teal-300">
                    Hệ thống tự động bắn thông báo mỗi ngày lúc <strong>{dailyTime}</strong> (có thể Tạm dừng / Gửi thử bên dưới).
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">Tiêu đề thông báo *</label>
              <Input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="VD: Đừng để mất chuỗi Streak hôm nay nhé!"
                maxLength={120}
                className="rounded-xl text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">Nội dung chi tiết *</label>
              <textarea
                rows={3}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Nhập nội dung thông báo sẽ hiện trên màn hình điện thoại / trình duyệt học viên..."
                maxLength={500}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-slate-400" /> Trang đích khi người dùng bấm vào thông báo (tùy chọn)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={url}
                  onChange={e => setUrl(e.target.value)}
                  placeholder="/roadmap hoặc https://..."
                  className="rounded-xl text-xs flex-1 min-w-[200px]"
                />
                {['/roadmap', '/exams', '/dictionary'].map(path => (
                  <button
                    key={path}
                    type="button"
                    onClick={() => setUrl(path)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    {path}
                  </button>
                ))}
              </div>
            </div>

            {/* LIVE PREVIEW */}
            <div className="p-3.5 rounded-2xl bg-slate-900 text-white border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="flex items-center gap-1.5 font-bold text-emerald-400">
                  <span className="w-4 h-4 rounded bg-emerald-600 text-white inline-flex items-center justify-center text-[10px]">
                    絆
                  </span>
                  KIZUNA · Xem trước Thông báo Đẩy (FCM)
                </span>
                <span>
                  {deliveryType === 'IMMEDIATE'
                    ? 'Ngay bây giờ'
                    : deliveryType === 'SCHEDULED'
                    ? `Hẹn giờ: ${scheduledLocal.replace('T', ' ')}`
                    : `Hằng ngày · ${dailyTime}`}
                </span>
              </div>
              <div className="text-sm font-extrabold truncate">{title.trim() || 'Tiêu đề thông báo sẽ hiển thị tại đây'}</div>
              <div className="text-xs text-slate-300 line-clamp-2">
                {message.trim() || 'Nội dung tin nhắn gửi tới người dùng trên Web PWA & Android...'}
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <Button
                type="submit"
                disabled={submitting}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-11 px-5 text-sm font-extrabold shadow-sm shadow-emerald-600/20 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : deliveryType === 'IMMEDIATE' ? (
                  <Send className="w-4 h-4 mr-2" />
                ) : deliveryType === 'SCHEDULED' ? (
                  <Clock className="w-4 h-4 mr-2" />
                ) : (
                  <Repeat className="w-4 h-4 mr-2" />
                )}
                {deliveryType === 'IMMEDIATE'
                  ? `Gửi ngay (${audienceType === 'ALL' ? 'Tất cả' : `${selectedUserIds.length} người`})`
                  : deliveryType === 'SCHEDULED'
                  ? `Đặt lịch gửi (${audienceType === 'ALL' ? 'Tất cả' : `${selectedUserIds.length} người`})`
                  : `Kích hoạt gửi hằng ngày lúc ${dailyTime}`}
              </Button>
            </div>
          </div>
        </BentoBox>

        {/* RIGHT: CHỌN ĐỐI TƯỢNG NHẬN (ALL HOẶC BẤM ADD TỪNG ĐỐI TƯỢNG) */}
        <BentoBox colSpan="col-span-12 lg:col-span-5">
          <div className="space-y-4">
            <h3 className="text-base font-extrabold text-slate-800 dark:text-white">
              2. Đối tượng nhận thông báo
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAudienceType('ALL')}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  audienceType === 'ALL'
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-1.5 font-extrabold text-xs text-slate-900 dark:text-white">
                  <Users className="w-4 h-4 text-emerald-600" /> Tất cả (All)
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Toàn bộ {activeUsers.length} người dùng
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAudienceType('SELECTED_USERS')}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  audienceType === 'SELECTED_USERS'
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-1.5 font-extrabold text-xs text-slate-900 dark:text-white">
                  <UserPlus className="w-4 h-4 text-indigo-600" /> Chọn đối tượng
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Đã thêm {selectedUserIds.length} người nhận
                </div>
              </button>
            </div>

            {audienceType === 'ALL' ? (
              <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200 space-y-1.5">
                <div className="font-extrabold">Gửi toàn hệ thống</div>
                <p className="text-[11px] leading-relaxed text-emerald-800/80 dark:text-emerald-300/80">
                  Thông báo sẽ được gửi đến toàn bộ tài khoản học viên qua chuông thông báo trong ứng dụng và thông báo đẩy trên Web PWA &amp; Android.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Mục nhận đã chọn (Chips) */}
                <div className="p-3 rounded-2xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-indigo-900 dark:text-indigo-200">
                    <span>Mục nhận đã chọn ({selectedUsers.length})</span>
                    {selectedUsers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedUserIds([])}
                        className="text-rose-600 hover:underline cursor-pointer font-bold"
                      >
                        Xóa tất cả
                      </button>
                    )}
                  </div>
                  {selectedUsers.length === 0 ? (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                      Chưa có đối tượng nào — bấm nút <strong>+ Thêm</strong> ở danh sách bên dưới.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {selectedUsers.map(u => (
                        <span
                          key={u.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-[11px] font-bold text-slate-800 dark:text-slate-100"
                        >
                          <span className="truncate max-w-[150px]">{u.fullName || u.username || u.email}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveRecipient(u.id)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Gỡ khỏi mục nhận"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tìm & bấm Add từng đối tượng */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <Input
                      value={userSearch}
                      onChange={e => setUserSearch(e.target.value)}
                      placeholder="Tìm tên, email học viên..."
                      className="pl-8 rounded-xl text-xs h-9"
                    />
                  </div>
                  <select
                    value={userLevelFilter}
                    onChange={e => setUserLevelFilter(e.target.value)}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  >
                    <option value="ALL">Mọi trình độ</option>
                    <option value="N5">N5</option>
                    <option value="N4">N4</option>
                    <option value="N3">N3</option>
                    <option value="N2">N2</option>
                    <option value="N1">N1</option>
                  </select>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Tìm thấy {candidateUsers.length} tài khoản</span>
                  {candidateUsers.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddAllFiltered}
                      className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                    >
                      + Thêm tất cả ({candidateUsers.length})
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                  {candidateUsers.slice(0, 50).map(u => {
                    const isAdded = selectedSet.has(u.id);
                    return (
                      <div
                        key={u.id}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 dark:text-white truncate">
                            {u.fullName || u.username || u.id}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {u.email || u.id} · <span className="font-semibold text-emerald-700 dark:text-emerald-400">{u.level || 'N5'}</span>
                          </div>
                        </div>
                        {isAdded ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleRemoveRecipient(u.id)}
                            className="h-7 px-2.5 rounded-lg text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50 cursor-pointer shrink-0"
                          >
                            Gỡ
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleAddRecipient(u.id)}
                            className="h-7 px-2.5 rounded-lg text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shrink-0 font-bold"
                          >
                            + Thêm
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  {candidateUsers.length === 0 && (
                    <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                      Không tìm thấy người dùng phù hợp
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </BentoBox>
      </form>

      {/* DANH SÁCH CHIẾN DỊCH & LỊCH GỬI DAILY / HẸN GIỜ */}
      <BentoBox colSpan="col-span-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-800 dark:text-white">
              Lịch sử gửi &amp; Chiến dịch tự động ({campaigns.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Quản lý các thông báo đã gửi, đang hẹn giờ và lịch gửi hằng ngày (Daily).
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'ALL', label: 'Tất cả' },
                { id: 'DAILY', label: 'Hằng ngày (Daily)' },
                { id: 'SCHEDULED', label: 'Hẹn giờ' },
                { id: 'IMMEDIATE', label: 'Gửi ngay' }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                  historyFilter === tab.id
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Đang tải danh sách thông báo...
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
            Chưa có chiến dịch thông báo nào trong mục này. Hãy soạn và gửi thông báo đầu tiên ở phía trên.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredCampaigns.map(c => {
              const badge = STATUS_BADGES[c.status] || {
                label: c.status,
                cls: 'bg-slate-100 text-slate-700 border-slate-200'
              };
              const isBusy = busyId === c.id;
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={`border text-[10px] font-bold ${badge.cls}`}>{badge.label}</Badge>
                      <Badge className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px]">
                        {c.deliveryType === 'DAILY'
                          ? `Daily · ${c.dailyTime || '--:--'}`
                          : c.deliveryType === 'SCHEDULED'
                          ? `Hẹn giờ · ${c.scheduledAt ? new Date(c.scheduledAt).toLocaleString('vi-VN') : ''}`
                          : 'Gửi ngay'}
                      </Badge>
                      <Badge className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px]">
                        {c.audienceType === 'ALL'
                          ? 'Tất cả người dùng'
                          : `${c.recipientUserIds?.length || 0} đối tượng đã chọn`}
                      </Badge>
                      {c.sentCount > 0 && (
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                          Đã bắn {c.sentCount} lần
                        </span>
                      )}
                    </div>

                    <div className="font-extrabold text-sm text-slate-900 dark:text-white">{c.title}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">{c.message}</div>

                    {c.audienceType === 'SELECTED_USERS' && c.recipientLabels?.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Người nhận: {c.recipientLabels.slice(0, 4).join(', ')}
                        {c.recipientLabels.length > 4 ? ` (+${c.recipientLabels.length - 4} người khác)` : ''}
                      </div>
                    )}
                    {c.deliveryNote && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.deliveryNote}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    {c.deliveryType === 'DAILY' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleToggleDaily(c)}
                        className="rounded-xl text-xs cursor-pointer h-8"
                      >
                        {c.active ? <Pause className="w-3.5 h-3.5 mr-1 text-amber-600" /> : <Play className="w-3.5 h-3.5 mr-1 text-emerald-600" />}
                        {c.active ? 'Tạm dừng' : 'Bật lại'}
                      </Button>
                    )}
                    {(c.deliveryType === 'DAILY' || c.deliveryType === 'SCHEDULED') && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleTriggerNow(c)}
                        className="rounded-xl text-xs cursor-pointer h-8 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                      >
                        <Send className="w-3.5 h-3.5 mr-1" /> Gửi thử ngay
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={isBusy}
                      onClick={() => handleDelete(c)}
                      title="Hủy & xóa chiến dịch"
                      className="rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer h-8 w-8"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </BentoBox>
    </div>
  );
};

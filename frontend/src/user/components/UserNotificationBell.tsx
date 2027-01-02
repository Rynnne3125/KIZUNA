import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, CheckCheck, ExternalLink, RefreshCw, Inbox, Loader2, X } from 'lucide-react';
import type { User } from '../types/auth';
import type { UserNavTab } from './UserNavbar';
import { userNotificationService, type UserNotification } from '../services/userNotificationService';
import { fcmPushService, type PushSubscriptionState } from '../services/fcmPushService';

interface UserNotificationBellProps {
  user: User | null;
  onNavigate?: (tab: UserNavTab) => void;
  compact?: boolean;
}

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return new Date(ts).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function resolveTabFromUrl(rawUrl?: string): UserNavTab | null {
  if (!rawUrl) return null;
  const clean = rawUrl.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  const map: Record<string, UserNavTab> = {
    '': 'home',
    home: 'home',
    vocab: 'vocab',
    dictionary: 'vocab',
    grammar: 'grammar',
    kanji: 'kanji',
    roadmap: 'roadmap',
    library: 'library',
    exam: 'exam',
    exams: 'exam',
    profile: 'profile'
  };
  return map[clean] || null;
}

export const UserNotificationBell: React.FC<UserNotificationBellProps> = ({
  user,
  onNavigate,
  compact = false
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<UserNotification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() =>
    user?.id ? userNotificationService.getReadIds(user.id) : new Set()
  );
  const [pushState, setPushState] = useState<PushSubscriptionState>(() => fcmPushService.getPermissionState());
  const [subscribingPush, setSubscribingPush] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [incomingToast, setIncomingToast] = useState<UserNotification | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedFeedRef = useRef(false);

  useEffect(() => {
    if (!user?.id) {
      setReadIds(new Set());
      return;
    }
    let cancelled = false;
    initializedFeedRef.current = false;
    seenIdsRef.current = new Set();
    setReadIds(userNotificationService.getReadIds(user.id));
    fcmPushService.initForUser(user.id).then(state => {
      if (!cancelled) setPushState(state);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const list = await userNotificationService.fetchForUser(user);
      const currentRead = userNotificationService.getReadIds(user.id);
      list.forEach(n => {
        if (n.read) currentRead.add(n.id);
      });
      if (initializedFeedRef.current) {
        const brandNew = list.find(n => !seenIdsRef.current.has(n.id) && !currentRead.has(n.id));
        if (brandNew) {
          setIncomingToast(brandNew);
          fcmPushService.showBrowserPopup(brandNew.title, brandNew.message, brandNew.url);
        }
      } else {
        initializedFeedRef.current = true;
      }
      list.forEach(n => seenIdsRef.current.add(n.id));
      setItems(list);
      setReadIds(currentRead);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!incomingToast) return;
    const t = window.setTimeout(() => setIncomingToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [incomingToast]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!user?.id) return;

    const handleRefresh = () => {
      void loadNotifications();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadNotifications();
      }
    };

    window.addEventListener('kizuna_notifications_updated', handleRefresh);
    window.addEventListener('storage', handleRefresh);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadNotifications();
      }
    }, 10_000);

    return () => {
      window.removeEventListener('kizuna_notifications_updated', handleRefresh);
      window.removeEventListener('storage', handleRefresh);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, [user?.id, loadNotifications]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const unreadCount = useMemo(
    () => items.filter(item => !readIds.has(item.id)).length,
    [items, readIds]
  );

  if (!user) return null;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void loadNotifications();
    }
  };

  const handleMarkAllRead = () => {
    const updated = userNotificationService.markAllAsRead(
      user.id,
      items.map(i => i.id)
    );
    setReadIds(new Set(updated));
  };

  const handleEnablePush = async () => {
    setSubscribingPush(true);
    setPushMessage(null);
    try {
      const res = await fcmPushService.subscribePush(user.id);
      setPushState(res.state);
      setPushMessage(res.message);
    } finally {
      setSubscribingPush(false);
    }
  };

  const handleItemClick = (item: UserNotification) => {
    const updated = userNotificationService.markAsRead(user.id, item.id);
    setReadIds(new Set(updated));
    setOpen(false);

    const targetUrl = (item.url || '').trim();
    if (!targetUrl) return;
    if (/^https?:\/\//i.test(targetUrl)) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const targetTab = resolveTabFromUrl(targetUrl);
    if (targetTab && onNavigate) {
      onNavigate(targetTab);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className={`relative ${
          compact ? 'w-8 h-8' : 'w-9 h-9'
        } bg-white dark:bg-slate-800 border border-emerald-100 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-700 shadow-xs transition-colors cursor-pointer`}
        title="Thông báo"
        aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Bell className={`${compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'} ${unreadCount > 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}`} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold leading-none flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Hộp thông báo"
          className="absolute right-0 mt-2 w-[min(calc(100vw-1.5rem),23rem)] rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-700 shadow-xl z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/90">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                Thông báo
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300">
                  {unreadCount} mới
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void loadNotifications()}
                disabled={loading}
                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                title="Tải lại thông báo"
                aria-label="Tải lại thông báo"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Đánh dấu tất cả đã đọc"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Đọc hết</span>
                </button>
              )}
            </div>
          </div>

          {/* Trạng thái nhận thông báo đẩy (Firebase FCM + Pop-up trình duyệt) */}
          {pushState !== 'unsupported' && (
            <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2 text-[11px]">
                <BellRing className={`w-3.5 h-3.5 shrink-0 ${pushState === 'subscribed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`} />
                <span className="text-slate-700 dark:text-slate-200 font-semibold truncate">
                  {pushState === 'subscribed'
                    ? 'Đã bật thông báo đẩy trên thiết bị này'
                    : pushState === 'denied'
                    ? 'Trình duyệt đang chặn thông báo đẩy'
                    : 'Bật thông báo đẩy nhắc học hằng ngày'}
                </span>
              </div>
              {pushState !== 'subscribed' && (
                <button
                  type="button"
                  onClick={() => void handleEnablePush()}
                  disabled={subscribingPush}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  {subscribingPush && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>Bật ngay</span>
                </button>
              )}
            </div>
          )}

          {pushMessage && (
            <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-600 dark:text-slate-300">
              {pushMessage}
            </div>
          )}

          <div className="max-h-[65vh] sm:max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <div className="py-10 px-6 text-center space-y-2">
                <div className="w-10 h-10 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                  <Inbox className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Chưa có thông báo nào
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Các thông báo nhắc học và cập nhật mới từ KIZUNA sẽ hiển thị tại đây.
                </p>
              </div>
            ) : (
              items.map(item => {
                const isUnread = !readIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-start gap-3 ${
                      isUnread
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/25 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        isUnread ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-xs leading-snug ${
                            isUnread
                              ? 'font-extrabold text-slate-900 dark:text-white'
                              : 'font-semibold text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 whitespace-nowrap">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                        {item.message}
                      </p>
                      {item.url && (
                        <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 pt-0.5">
                          <span>Mở liên kết</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Banner thông báo nổi trượt xuống ngay khi có tin mới */}
      {incomingToast && (
        <div
          role="status"
          className="fixed top-16 right-4 z-[60] w-[min(calc(100vw-2rem),22rem)] rounded-2xl bg-slate-900 text-white border border-emerald-500/40 shadow-2xl p-3.5 flex items-start gap-3 animate-in fade-in slide-in-from-top-3 duration-200"
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4 text-emerald-400" />
          </div>
          <button
            type="button"
            onClick={() => {
              const target = incomingToast;
              setIncomingToast(null);
              handleItemClick(target);
            }}
            className="flex-1 min-w-0 text-left cursor-pointer space-y-0.5"
          >
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
              Thông báo mới từ KIZUNA
            </div>
            <div className="text-xs font-extrabold text-white truncate">{incomingToast.title}</div>
            <div className="text-[11px] text-slate-300 line-clamp-2">{incomingToast.message}</div>
          </button>
          <button
            type="button"
            onClick={() => setIncomingToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer shrink-0"
            aria-label="Đóng thông báo nổi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

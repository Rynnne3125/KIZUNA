import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, firebaseConfig } from '../../config/firebase';
import type { User } from '../types/auth';
import { authService } from './authService';
import { fetchWithBackendJwt } from './backendFetch';
import { shouldSkipFirestore, handleFirestoreError } from '../utils/firestoreGuard';

export interface UserNotification {
  id: string;
  campaignId?: string;
  title: string;
  message: string;
  url?: string;
  deliveryType?: 'IMMEDIATE' | 'SCHEDULED' | 'DAILY' | string;
  audienceType?: 'ALL' | 'SELECTED_USERS' | string;
  recipientUserIds?: string[];
  createdBy?: string;
  createdAt: string;
  read?: boolean;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const LOCAL_INBOX_KEY = 'kizuna_user_notifications_cache';
const READ_IDS_PREFIX = 'kizuna_read_notifications_';

const isFirestoreUsable = Boolean(
  db &&
    firebaseConfig?.apiKey &&
    firebaseConfig.apiKey !== 'dummy_api_key_for_ui_testing' &&
    firebaseConfig.apiKey !== 'your_firebase_api_key_here'
);

function matchesUser(item: UserNotification, user: User): boolean {
  if (!item || !item.id) return false;
  if (!item.audienceType || String(item.audienceType).toUpperCase() === 'ALL') {
    return true;
  }
  const targets = Array.isArray(item.recipientUserIds) ? item.recipientUserIds : [];
  const identifiers = [user.id, user.email, user.username]
    .filter(Boolean)
    .map(v => String(v).trim().toLowerCase());
  return targets.some(t => identifiers.includes(String(t || '').trim().toLowerCase()));
}

function normalizeNotification(raw: any): UserNotification | null {
  if (!raw || typeof raw !== 'object' || !raw.title) return null;
  const id = String(raw.id || '').trim();
  if (!id) return null;
  return {
    id,
    campaignId: raw.campaignId ? String(raw.campaignId) : undefined,
    title: String(raw.title),
    message: String(raw.message || ''),
    url: raw.url ? String(raw.url) : '',
    deliveryType: raw.deliveryType ? String(raw.deliveryType) : 'IMMEDIATE',
    audienceType: raw.audienceType ? String(raw.audienceType) : 'ALL',
    recipientUserIds: Array.isArray(raw.recipientUserIds) ? raw.recipientUserIds.map(String) : [],
    createdBy: raw.createdBy ? String(raw.createdBy) : undefined,
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
    read: raw.read === true
  };
}

function readLocalInbox(user: User): UserNotification[] {
  try {
    const raw = localStorage.getItem(LOCAL_INBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeNotification)
      .filter((n): n is UserNotification => Boolean(n && matchesUser(n, user)));
  } catch {
    return [];
  }
}

export const userNotificationService = {
  async fetchForUser(user: User | null): Promise<UserNotification[]> {
    if (!user?.id) return [];

    const merged = new Map<string, UserNotification>();
    const serverReadIds: string[] = [];
    const addItems = (items: UserNotification[]) => {
      for (const item of items) {
        if (matchesUser(item, user)) {
          if (item.read) serverReadIds.push(item.id);
          const existing = merged.get(item.id);
          if (!existing) {
            merged.set(item.id, item);
          } else if (item.read && !existing.read) {
            merged.set(item.id, { ...existing, read: true });
          }
        }
      }
    };

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    // 1. Fetch from Spring Boot Backend API (JWT endpoint with auto-refresh when available)
    if (!isOffline) {
      let fetchedFromBackend = false;
      if (authService.getBackendJwt() || authService.getCurrentUser()) {
        try {
          const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/notifications?limit=30`, {
            signal: AbortSignal.timeout(4000)
          });
          if (res.ok) {
            const json = await res.json();
            const rows = Array.isArray(json?.data) ? json.data : [];
            addItems(rows.map(normalizeNotification).filter((n): n is UserNotification => Boolean(n)));
            fetchedFromBackend = true;
          }
        } catch {
          // Fall through to feed endpoint
        }
      }

      if (!fetchedFromBackend) {
        try {
          const params = new URLSearchParams({
            limit: '30',
            userId: user.id || '',
            username: user.username || '',
            email: user.email || ''
          });
          const res = await fetch(`${API_BASE_URL}/api/v1/notifications/feed?${params.toString()}`, {
            signal: AbortSignal.timeout(4000)
          });
          if (res.ok) {
            const json = await res.json();
            const rows = Array.isArray(json?.data) ? json.data : [];
            addItems(rows.map(normalizeNotification).filter((n): n is UserNotification => Boolean(n)));
          }
        } catch {
          // Fallback smoothly to Firestore + local cache
        }
      }
    }

    // 2. Also pull from Firestore user_notifications (broadcast ALL + targeted to user.id)
    if (!isOffline && isFirestoreUsable && !shouldSkipFirestore() && db) {
      try {
        const colRef = collection(db, 'user_notifications');
        const queries = [
          getDocs(query(colRef, where('audienceType', '==', 'ALL'))),
          getDocs(query(colRef, where('recipientUserIds', 'array-contains', user.id)))
        ];
        const results = await Promise.allSettled(queries);
        for (const r of results) {
          if (r.status === 'fulfilled') {
            const list = r.value.docs
              .map(d => normalizeNotification({ ...d.data(), id: d.id }))
              .filter((n): n is UserNotification => Boolean(n));
            addItems(list);
          } else {
            handleFirestoreError(r.reason);
          }
        }
      } catch (err) {
        handleFirestoreError(err);
      }
    }

    // 3. Merge local cache (instant visibility on same browser / offline fallback)
    addItems(readLocalInbox(user));

    // Sync server-persisted read state into local cache so offline views remain consistent
    if (serverReadIds.length > 0) {
      const nextRead = this.getReadIds(user.id);
      let changed = false;
      for (const id of serverReadIds) {
        if (!nextRead.has(id)) {
          nextRead.add(id);
          changed = true;
        }
      }
      if (changed) {
        try {
          localStorage.setItem(`${READ_IDS_PREFIX}${user.id}`, JSON.stringify(Array.from(nextRead).slice(-300)));
        } catch {}
      }
    }

    const sorted = Array.from(merged.values())
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, 50);

    return sorted;
  },

  getReadIds(userId: string): Set<string> {
    if (!userId) return new Set();
    try {
      const raw = localStorage.getItem(`${READ_IDS_PREFIX}${userId}`);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
    } catch {
      return new Set();
    }
  },

  markAsRead(userId: string, notificationId: string): Set<string> {
    const next = this.getReadIds(userId);
    next.add(notificationId);
    try {
      localStorage.setItem(`${READ_IDS_PREFIX}${userId}`, JSON.stringify(Array.from(next).slice(-300)));
    } catch {}
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      void fetchWithBackendJwt(`${API_BASE_URL}/api/v1/notifications/${encodeURIComponent(notificationId)}/read`, {
        method: 'POST'
      }).catch(() => {});
    }
    return next;
  },

  markAllAsRead(userId: string, notificationIds: string[]): Set<string> {
    const next = this.getReadIds(userId);
    notificationIds.forEach(id => next.add(id));
    try {
      localStorage.setItem(`${READ_IDS_PREFIX}${userId}`, JSON.stringify(Array.from(next).slice(-300)));
    } catch {}
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      void fetchWithBackendJwt(`${API_BASE_URL}/api/v1/notifications/read-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: notificationIds })
      }).catch(() => {});
    }
    return next;
  }
};

import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import app, { firebaseConfig } from '../../config/firebase';
import { authService } from './authService';

export type PushSubscriptionState =
  | 'unsupported'
  | 'denied'
  | 'unsubscribed'
  | 'subscribed';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const ENV_VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim();
const LOCAL_FCM_TOKEN_KEY = 'kizuna_fcm_web_token';

let cachedVapidKey: string | null = ENV_VAPID_KEY || null;
let foregroundListenerAttached = false;

async function resolveVapidKey(): Promise<string> {
  if (cachedVapidKey !== null) return cachedVapidKey;
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/notifications/public-config`, {
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) {
      const json = await res.json();
      const key = String(json?.data?.vapidKey || '').trim();
      if (key) {
        cachedVapidKey = key;
        return key;
      }
    }
  } catch {
    // Ignore when backend is offline
  }
  cachedVapidKey = '';
  return '';
}

function isFirebaseConfigured(): boolean {
  return Boolean(
    app &&
      firebaseConfig?.apiKey &&
      firebaseConfig.apiKey !== 'dummy_api_key_for_ui_testing' &&
      firebaseConfig.apiKey !== 'your_firebase_api_key_here' &&
      firebaseConfig.projectId &&
      firebaseConfig.messagingSenderId &&
      firebaseConfig.appId
  );
}

async function registerFcmServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  const params = new URLSearchParams({
    apiKey: firebaseConfig.apiKey,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    messagingSenderId: firebaseConfig.messagingSenderId,
    appId: firebaseConfig.appId
  });
  try {
    return await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${params.toString()}`, {
      scope: '/'
    });
  } catch (err) {
    console.warn('[FCM] Could not register firebase-messaging-sw.js:', err);
    return null;
  }
}

async function sendTokenToBackend(token: string, userId?: string): Promise<boolean> {
  const jwt = authService.getBackendJwt();
  const currentUser = authService.getCurrentUser();
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (jwt) headers.Authorization = `Bearer ${jwt}`;
    const res = await fetch(`${API_BASE_URL}/api/v1/notifications/fcm-token`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        token,
        platform: 'WEB',
        userId: userId || currentUser?.id || '',
        username: currentUser?.username || currentUser?.email || ''
      }),
      signal: AbortSignal.timeout(6000)
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function acquireAndSyncFcmToken(userId: string): Promise<{ token: string | null; synced: boolean }> {
  if (!isFirebaseConfigured()) return { token: null, synced: false };
  const vapidKey = await resolveVapidKey();
  if (!vapidKey) return { token: null, synced: false };

  try {
    const supported = await isSupported();
    if (!supported) return { token: null, synced: false };

    const swReg = await registerFcmServiceWorker();
    if (!swReg) return { token: null, synced: false };

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swReg
    });

    if (token) {
      try {
        localStorage.setItem(LOCAL_FCM_TOKEN_KEY, token);
      } catch {}
      const synced = await sendTokenToBackend(token, userId);
      if (!foregroundListenerAttached) {
        foregroundListenerAttached = true;
        onMessage(messaging, payload => {
          const title = payload?.notification?.title || payload?.data?.title || 'KIZUNA - Thông báo mới';
          const body = payload?.notification?.body || payload?.data?.message || '';
          const path = payload?.data?.path || '/roadmap';
          fcmPushService.showBrowserPopup(title, body, path);
          window.dispatchEvent(new Event('kizuna_notifications_updated'));
        });
      }
      return { token, synced };
    }
  } catch (err) {
    console.warn('[FCM] getToken skipped:', err);
  }
  return { token: null, synced: false };
}

export const fcmPushService = {
  getPermissionState(): PushSubscriptionState {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'granted') return 'subscribed';
    if (Notification.permission === 'denied') return 'denied';
    return 'unsubscribed';
  },

  async initForUser(userId: string): Promise<PushSubscriptionState> {
    const state = this.getPermissionState();
    if (state === 'subscribed' && userId) {
      void acquireAndSyncFcmToken(userId);
    }
    return state;
  },

  async subscribePush(userId: string): Promise<{ state: PushSubscriptionState; message: string }> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return {
        state: 'unsupported',
        message: 'Trình duyệt hiện tại không hỗ trợ Web Push Notification.'
      };
    }

    if (Notification.permission === 'denied') {
      return {
        state: 'denied',
        message: 'Trình duyệt đang chặn thông báo. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ → Thông báo → Cho phép rồi tải lại trang.'
      };
    }

    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        return {
          state: perm === 'denied' ? 'denied' : 'unsubscribed',
          message: 'Bạn chưa cấp quyền nhận thông báo cho trình duyệt.'
        };
      }

      const { token, synced } = await acquireAndSyncFcmToken(userId);
      if (token && synced) {
        return {
          state: 'subscribed',
          message: 'Đã bật thông báo đẩy Firebase (FCM) thành công trên thiết bị này!'
        };
      }
      if (token) {
        return {
          state: 'subscribed',
          message: 'Đã bật thông báo đẩy trình duyệt & tạo FCM token thành công.'
        };
      }
      return {
        state: 'subscribed',
        message: 'Đã bật thông báo đẩy trình duyệt thành công!'
      };
    } catch (err: any) {
      return {
        state: this.getPermissionState(),
        message: err?.message || 'Không thể bật thông báo đẩy lúc này.'
      };
    }
  },

  showBrowserPopup(title: string, body: string, path?: string): void {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      const notif = new Notification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png'
      });
      notif.onclick = () => {
        window.focus();
        notif.close();
        if (path && /^https?:\/\//i.test(path)) {
          window.open(path, '_blank', 'noopener,noreferrer');
        }
      };
    } catch {
      // Some mobile WebViews restrict direct `new Notification()` constructor
    }
  }
};

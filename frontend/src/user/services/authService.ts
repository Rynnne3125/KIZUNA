import { User, Role, LoginCredentials, RegisterData } from '../types/auth';
import { db, auth, firebaseConfig } from '../../config/firebase';
import { doc, setDoc, updateDoc, collection, getDocs, getDoc, query, where, limit } from 'firebase/firestore';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  fetchSignInMethodsForEmail,
  updateProfile
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { emailService, OFFICIAL_SENDER_EMAIL } from './emailService';
import { validateEmail, validateFullName, validatePassword } from '../utils/authValidation';
import { fetchPublicSystemStatus } from './systemStatusService';

export const ADMIN_EMAILS = [
  'banhbeothuy10@gmail.com',
  'phongtt.23it@vku.udn.vn',
  'admin@kizuna.com'
];

export function isAdminEmail(email: string): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return ADMIN_EMAILS.includes(clean) || clean === 'admin';
}

const TOKEN_KEY = 'kizuna_token';
const BACKEND_JWT_KEY = 'kizuna_backend_jwt';
const USER_KEY = 'kizuna_user';
const SESSION_EXPIRES_KEY = 'kizuna_session_expires_at';
const OTP_STORAGE_KEY = 'kizuna_pending_otp';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

const isFirebaseAuthReady = Boolean(
  auth &&
  firebaseConfig?.apiKey &&
  firebaseConfig.apiKey !== 'dummy_api_key_for_ui_testing' &&
  firebaseConfig.apiKey !== 'your_firebase_api_key_here'
);

function createUseGoogleAuthError(email: string): Error & { code: string; email: string } {
  const err = new Error('Email này đã đăng nhập bằng Google. Vui lòng tiếp tục bằng Google.') as Error & { code: string; email: string };
  err.code = 'USE_GOOGLE_AUTH';
  err.email = email;
  return err;
}

async function requestBackendJwtLogin(
  usernameOrEmail: string,
  password: string
): Promise<{
  token: string | null;
  firebaseCustomToken: string | null;
  username?: string;
  role?: string;
  userId?: string;
  fullName?: string;
  email?: string;
  placementCompleted?: boolean;
}> {
  if (!usernameOrEmail || !password) return { token: null, firebaseCustomToken: null };
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameOrEmail, password }),
      signal: AbortSignal.timeout(15000)
    });
    let payload: any = null;
    try {
      payload = await res.json();
    } catch {}
    if (!res.ok) {
      if (payload?.message === 'USE_GOOGLE_AUTH') {
        throw createUseGoogleAuthError(usernameOrEmail);
      }
      return { token: null, firebaseCustomToken: null };
    }
    const data = payload?.data;
    const jwt = data?.token;
    const customToken = typeof data?.firebaseCustomToken === 'string' ? data.firebaseCustomToken : null;
    if (customToken && isFirebaseAuthReady && auth) {
      try {
        await signInWithCustomToken(auth, customToken);
      } catch (e) {
        console.warn('[Firebase Auth] Custom token sign-in skipped:', e);
      }
    }
    if (typeof jwt === 'string' && jwt.includes('.')) {
      localStorage.setItem(BACKEND_JWT_KEY, jwt);
      return {
        token: jwt,
        firebaseCustomToken: customToken,
        username: data?.username,
        role: data?.role,
        userId: typeof data?.userId === 'string' ? data.userId : undefined,
        fullName: typeof data?.fullName === 'string' ? data.fullName : undefined,
        email: typeof data?.email === 'string' ? data.email : undefined,
        placementCompleted: typeof data?.placementCompleted === 'boolean' ? data.placementCompleted : undefined
      };
    }
  } catch (err: any) {
    if (err?.code === 'USE_GOOGLE_AUTH') throw err;
    // Backend may be offline in static/offline environments; Firestore session still works.
  }
  return { token: null, firebaseCustomToken: null };
}

let inFlightBackendJwtPromise: Promise<string | null> | null = null;

function isJwtExpired(token: string, skewSeconds = 30): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || token.includes('mock_signature')) return true;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === 'number') {
      return payload.exp * 1000 <= Date.now() + skewSeconds * 1000;
    }
    return false;
  } catch {
    return true;
  }
}

async function requestBackendJwtFromFirebase(
  fbUser: any,
  forceIdTokenRefresh = false
): Promise<{
  token: string | null;
  status?: number;
  forbiddenMessage?: string;
  firebaseCustomToken?: string | null;
  userId?: string;
  placementCompleted?: boolean;
}> {
  try {
    if (!fbUser || typeof fbUser.getIdToken !== 'function') return { token: null };
    const idToken = await fbUser.getIdToken(forceIdTokenRefresh);
    if (!idToken) return { token: null };
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/firebase-exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(15000)
    });
    if (res.status === 403) {
      let msg = 'Hệ thống hiện đang tạm đóng cổng đăng ký tài khoản mới.';
      try {
        const errJson = await res.json();
        if (errJson?.message) msg = errJson.message;
      } catch {}
      return { token: null, status: 403, forbiddenMessage: msg };
    }
    if (!res.ok) return { token: null, status: res.status };
    const payload = await res.json();
    const data = payload?.data;
    const jwt = typeof data?.token === 'string' && data.token.includes('.') ? data.token : null;
    if (jwt) {
      localStorage.setItem(BACKEND_JWT_KEY, jwt);
    }
    return {
      token: jwt,
      status: res.status,
      firebaseCustomToken: typeof data?.firebaseCustomToken === 'string' ? data.firebaseCustomToken : null,
      userId: typeof data?.userId === 'string' ? data.userId : undefined,
      placementCompleted: typeof data?.placementCompleted === 'boolean' ? data.placementCompleted : undefined
    };
  } catch {
    // Non-fatal fallback
  }
  return { token: null };
}
// Chuẩn hóa role linh hoạt (hỗ trợ admin, ADMIN, ROLE_ADMIN,...)
export function normalizeRole(rawRole: any): Role {
  if (!rawRole) return 'ROLE_USER';
  const str = String(rawRole).trim().toLowerCase();
  return (str.includes('admin') || str === 'role_admin') ? 'ROLE_ADMIN' : 'ROLE_USER';
}

// Thời gian duy trì phiên đăng nhập tối đa: 24 giờ
export const SESSION_MAX_DURATION = 24 * 60 * 60 * 1000;

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const PASSWORD_SALT = 'kizuna_salt_sec_2026';

/**
 * Mã hóa mật khẩu bảo mật bằng SHA-256 kèm Salt
 */
export async function hashPassword(plainText: string): Promise<string> {
  if (!plainText) return '';
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const msgUint8 = new TextEncoder().encode(plainText + PASSWORD_SALT);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let hash = 0;
  for (let i = 0; i < plainText.length; i++) {
    hash = (hash << 5) - hash + plainText.charCodeAt(i);
    hash |= 0;
  }
  return `h_${Math.abs(hash)}_${PASSWORD_SALT}`;
}

export interface PendingOtpData {
  email: string;
  code: string;
  sender: string;
  expiresAt: number;
}

/**
 * Lấy chuỗi ngày lịch địa phương theo định dạng YYYY-MM-DD (dựa trên múi giờ thực tế của thiết bị)
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeDateToLocalString(dateOrIso?: string | null): string | null {
  if (!dateOrIso) return null;
  const trimmed = dateOrIso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  try {
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      return getLocalDateString(d);
    }
  } catch {
    // fallback
  }
  return trimmed.slice(0, 10);
}

export function calculateCalendarDaysDiff(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split('-').map(Number);
  const [ty, tm, td] = toDateStr.split('-').map(Number);
  const fromMidnight = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
  const toMidnight = new Date(ty, tm - 1, td, 0, 0, 0, 0);
  const diffMs = toMidnight.getTime() - fromMidnight.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export interface StreakEvaluationResult {
  newStreak: number;
  streakUpdated: boolean;
  daysDifference: number;
  isConsecutive: boolean;
  isBroken: boolean;
  shieldUsed?: boolean;
  remainingFreezes?: number;
  todayStr: string;
  message?: string;
}

export function evaluateDailyStreak(
  currentStreak: number = 0,
  lastActiveDateRaw?: string | null,
  now: Date = new Date(),
  streakFreezes: number = 0
): StreakEvaluationResult {
  const todayStr = getLocalDateString(now);
  const lastActiveStr = normalizeDateToLocalString(lastActiveDateRaw);

  if (!lastActiveStr) {
    return {
      newStreak: 1,
      streakUpdated: true,
      daysDifference: 0,
      isConsecutive: true,
      isBroken: false,
      todayStr,
      message: '🔥 Tuyệt vời! Bạn đã bắt đầu chuỗi học tập 1 ngày!'
    };
  }

  if (lastActiveStr === todayStr) {
    if ((currentStreak || 0) <= 0) {
      return {
        newStreak: 1,
        streakUpdated: true,
        daysDifference: 0,
        isConsecutive: true,
        isBroken: false,
        todayStr,
        message: '🔥 Tuyệt vời! Bạn đã bắt đầu chuỗi học tập mới hôm nay!'
      };
    }
    return {
      newStreak: currentStreak,
      streakUpdated: false,
      daysDifference: 0,
      isConsecutive: false,
      isBroken: false,
      todayStr
    };
  }

  const diffDays = calculateCalendarDaysDiff(lastActiveStr, todayStr);

  if (diffDays === 1) {
    const newStreak = (currentStreak || 0) + 1;
    return {
      newStreak,
      streakUpdated: true,
      daysDifference: 1,
      isConsecutive: true,
      isBroken: false,
      todayStr,
      message: `🔥 Tuyệt vời! Bạn đã duy trì chuỗi học tập ${newStreak} ngày liên tiếp!`
    };
  }

  // Nếu lỡ >= 1 ngày và có đủ Khiên Bảo Vệ Streak (1 khiên/ngày lỡ): tự động kích hoạt khiên giữ chuỗi!
  const missedDays = diffDays - 1;
  if (diffDays > 1 && streakFreezes >= missedDays && currentStreak > 0) {
    const newStreak = currentStreak + 1;
    const remaining = Math.max(0, streakFreezes - missedDays);
    return {
      newStreak,
      streakUpdated: true,
      daysDifference: diffDays,
      isConsecutive: true,
      isBroken: false,
      shieldUsed: true,
      remainingFreezes: remaining,
      todayStr,
      message: `🛡️ Khiên Bảo Vệ đã giữ chuỗi ${newStreak} ngày cho bạn! (Còn ${remaining} khiên)`
    };
  }

  if (diffDays > 1) {
    return {
      newStreak: 1,
      streakUpdated: true,
      daysDifference: diffDays,
      isConsecutive: false,
      isBroken: currentStreak > 0,
      todayStr,
      message: 'Chuỗi học tập mới đã bắt đầu hôm nay. Hãy duy trì đều đặn mỗi ngày nhé!'
    };
  }

  return {
    newStreak: Math.max(0, currentStreak || 0),
    streakUpdated: false,
    daysDifference: diffDays,
    isConsecutive: false,
    isBroken: false,
    todayStr
  };
}

/**
 * Kiểm tra xem chuỗi Streak có bị đứt do bỏ lỡ quá số ngày được Khiên bảo vệ hay không khi mở app.
 * KHÔNG tự cộng Streak khi chỉ mở app — Streak chỉ được cộng khi có thay đổi trong progress bài học.
 */
export function evaluateStreakExpiry(
  currentStreak: number = 0,
  lastActiveDateRaw?: string | null,
  now: Date = new Date(),
  streakFreezes: number = 0
): { expired: boolean; nextStreak: number; daysDifference: number } {
  if (!currentStreak || currentStreak <= 0) {
    return { expired: false, nextStreak: 0, daysDifference: 0 };
  }
  const todayStr = getLocalDateString(now);
  const lastActiveStr = normalizeDateToLocalString(lastActiveDateRaw);
  if (!lastActiveStr) {
    return { expired: false, nextStreak: currentStreak, daysDifference: 0 };
  }
  const diffDays = calculateCalendarDaysDiff(lastActiveStr, todayStr);
  const missedDays = diffDays - 1;
  if (diffDays > 1 && missedDays > (streakFreezes || 0)) {
    return { expired: true, nextStreak: 0, daysDifference: diffDays };
  }
  return { expired: false, nextStreak: currentStreak, daysDifference: diffDays };
}

export function hasLocalPlacementCache(userId?: string): boolean {
  if (!userId || typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(`kizuna_placement_${userId}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.testedAt || parsed?.assignedLevel);
  } catch {
    return false;
  }
}

export function isPlacementCompletedDoc(data: any): boolean {
  return Boolean(
    data?.placementCompleted ||
    data?.placementVerified ||
    data?.placementDetails?.testedAt ||
    data?.placementMethod
  );
}

export const authService = {
  /**
   * Kiểm tra hạn chuỗi Streak khi mở app / đăng nhập (chỉ reset về 0 nếu bị đứt chuỗi và không đủ Khiên).
   * Việc tăng Streak theo ngày chỉ diễn ra khi người dùng hoàn thành bài tập làm thay đổi progress.
   */
  async checkAndUpdateDailyStreak(targetUser?: User | null): Promise<{ user: User; evaluation: StreakEvaluationResult } | null> {
    const user = targetUser || this.getCurrentUser();
    if (!user || !user.id) return null;

    const todayStr = getLocalDateString(new Date());
    const expiry = evaluateStreakExpiry(
      user.currentStreak,
      user.lastActiveDate,
      new Date(),
      user.streakFreezes || 0
    );

    if (!expiry.expired) {
      return {
        user,
        evaluation: {
          newStreak: user.currentStreak || 0,
          streakUpdated: false,
          daysDifference: expiry.daysDifference,
          isConsecutive: false,
          isBroken: false,
          todayStr
        }
      };
    }

    const updatedUser: User = {
      ...user,
      currentStreak: 0
    };

    localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));

    try {
      const regRaw = localStorage.getItem('kizuna_registered_users');
      if (regRaw) {
        const regUsers = safeJsonParse<any[]>(regRaw, []);
        const idx = regUsers.findIndex((u: any) => u.id === user.id || (u.email && u.email.toLowerCase() === user.email?.toLowerCase()));
        if (idx >= 0) {
          regUsers[idx].currentStreak = 0;
          localStorage.setItem('kizuna_registered_users', JSON.stringify(regUsers));
        }
      }
    } catch {}

    if (db && user.id && (typeof navigator === 'undefined' || navigator.onLine)) {
      try {
        await updateDoc(doc(db, 'users', user.id), { currentStreak: 0 });
      } catch (err) {
        console.warn('[Streak] Lỗi cập nhật expiry Firestore users:', err);
      }
      try {
        await updateDoc(doc(db, 'leaderboard', user.id), {
          currentStreak: 0,
          updatedAt: new Date().toISOString()
        });
      } catch {}
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kizuna_user_updated', { detail: { user: updatedUser } }));
    }

    return {
      user: updatedUser,
      evaluation: {
        newStreak: 0,
        streakUpdated: true,
        daysDifference: expiry.daysDifference,
        isConsecutive: false,
        isBroken: true,
        todayStr
      }
    };
  },

  getToken(): string | null {
    return localStorage.getItem(BACKEND_JWT_KEY) || localStorage.getItem(TOKEN_KEY);
  },

  getBackendJwt(): string | null {
    const jwt = localStorage.getItem(BACKEND_JWT_KEY);
    if (jwt && !isJwtExpired(jwt)) return jwt;
    const tok = localStorage.getItem(TOKEN_KEY);
    if (tok && !isJwtExpired(tok)) return tok;
    return null;
  },

  /**
   * Ensure a valid, unexpired Spring Boot Backend JWT is stored in localStorage.
   * Deduplicates concurrent refreshes and safely exchanges the current Firebase user session when missing/expired/rejected.
   */
  async ensureBackendJwt(options?: { forceRefresh?: boolean }): Promise<string | null> {
    const forceRefresh = Boolean(options?.forceRefresh);
    if (!forceRefresh) {
      const existing = this.getBackendJwt();
      if (existing) return existing;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }

    if (inFlightBackendJwtPromise) {
      return inFlightBackendJwtPromise;
    }

    inFlightBackendJwtPromise = (async () => {
      try {
        if (!auth) return null;
        if (typeof (auth as any).authStateReady === 'function') {
          await (auth as any).authStateReady();
        }
        const fbUser = auth.currentUser;
        if (!fbUser) return null;

        const currentUser = this.getCurrentUser();
        const fbEmail = (
          fbUser.email ||
          (Array.isArray(fbUser.providerData)
            ? fbUser.providerData.find((p: any) => typeof p?.email === 'string' && p.email.trim())?.email
            : '') ||
          ''
        )
          .trim()
          .toLowerCase();
        if (currentUser) {
          const uiEmail = (currentUser.email || '').trim().toLowerCase();
          if (fbEmail && uiEmail && fbEmail !== uiEmail) {
            return null;
          }
          if (!fbEmail && fbUser.uid && currentUser.id && fbUser.uid !== currentUser.id) {
            return null;
          }
        }

        const exchange = await requestBackendJwtFromFirebase(fbUser, forceRefresh);
        if (exchange.token) {
          return exchange.token;
        }
        if (exchange.status === 401 || exchange.status === 403) {
          localStorage.removeItem(BACKEND_JWT_KEY);
        }
        return null;
      } catch {
        return null;
      } finally {
        inFlightBackendJwtPromise = null;
      }
    })();

    return inFlightBackendJwtPromise;
  },

  getCurrentUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    const token = localStorage.getItem(TOKEN_KEY);
    const expiresAtStr = localStorage.getItem(SESSION_EXPIRES_KEY);

    if (!raw || !token) return null;

    if (expiresAtStr) {
      const expiresAt = parseInt(expiresAtStr, 10);
      const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      // Khi mất mạng (Offline), giữ nguyên phiên cục bộ để người dùng vẫn học tập được
      if (!isBrowserOffline && Date.now() > expiresAt) {
        console.warn('[KIZUNA Auth] Phiên đăng nhập đã hết hạn 24 giờ. Tự động xóa phiên.');
        this.clearSession();
        return null;
      }
    } else {
      localStorage.setItem(SESSION_EXPIRES_KEY, (Date.now() + SESSION_MAX_DURATION).toString());
    }

    try {
      return JSON.parse(raw);
    } catch {
      this.clearSession();
      return null;
    }
  },

  setSession(token: string, user: User) {
    const expiresAt = Date.now() + SESSION_MAX_DURATION;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    localStorage.setItem(SESSION_EXPIRES_KEY, expiresAt.toString());
  },

  updateCurrentUser(updatedUser: Partial<User>) {
    const current = this.getCurrentUser();
    if (!current) return;
    const merged = { ...current, ...updatedUser };
    localStorage.setItem(USER_KEY, JSON.stringify(merged));
    const expiresAt = Date.now() + SESSION_MAX_DURATION;
    localStorage.setItem(SESSION_EXPIRES_KEY, expiresAt.toString());
    window.dispatchEvent(new Event('kizuna_user_updated'));
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(BACKEND_JWT_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(SESSION_EXPIRES_KEY);
    localStorage.removeItem(OTP_STORAGE_KEY);
  },

  getAuthHeaders(): Record<string, string> {
    const token = this.getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  },

  async getEmailAuthHint(email: string): Promise<{ exists: boolean; hasPassword: boolean; usesGoogle: boolean } | null> {
    const clean = (email || '').trim().toLowerCase();
    if (!clean || !clean.includes('@')) return null;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/provider-hint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
        signal: AbortSignal.timeout(3000)
      });
      if (!res.ok) return null;
      const payload = await res.json();
      const data = payload?.data;
      if (data && typeof data.exists === 'boolean') {
        return {
          exists: Boolean(data.exists),
          hasPassword: Boolean(data.hasPassword),
          usesGoogle: Boolean(data.usesGoogle)
        };
      }
    } catch {
      // Backend offline
    }
    return null;
  },

  /**
   * Kiểm tra email đã tồn tại trong hệ thống hay chưa và kiểm tra cổng đăng ký mới có đang mở không.
   */
  async checkEmailAvailability(email: string): Promise<{ exists: boolean; allowNewRegistrations: boolean }> {
    const clean = (email || '').trim().toLowerCase();
    const sysStatus = await fetchPublicSystemStatus();
    let allowNewRegistrations = sysStatus.allowNewRegistrations;

    if (!clean) {
      return { exists: false, allowNewRegistrations };
    }

    if (isAdminEmail(clean)) {
      return { exists: true, allowNewRegistrations };
    }

    // 1. Kiểm tra trên Spring Boot Backend (có quyền truy cập đầy đủ DB/Firestore/Firebase Admin)
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/check-email?email=${encodeURIComponent(clean)}`, {
          signal: AbortSignal.timeout(4000)
        });
        if (res.ok) {
          const json = await res.json();
          const data = json?.data;
          if (data && typeof data.allowNewRegistrations === 'boolean') {
            allowNewRegistrations = data.allowNewRegistrations;
          }
          if (data?.exists === true) {
            return { exists: true, allowNewRegistrations };
          }
        }
      } catch {
        // Backend offline -> tiếp tục kiểm tra Firestore / Firebase Auth / localStorage
      }
    }

    // 2. Kiểm tra trong Firestore (best-effort nếu quyền đọc cho phép)
    if (db && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      try {
        const snap = await getDocs(query(collection(db, 'users'), where('email', '==', clean), limit(1)));
        if (!snap.empty) {
          const docData = snap.docs[0].data();
          if (!docData?.isDeleted) {
            return { exists: true, allowNewRegistrations };
          }
        }
      } catch {
        // Firestore rules chặn anonymous read trên users — bỏ qua
      }
    }

    // 3. Kiểm tra trên Firebase Auth (best-effort)
    if (isFirebaseAuthReady && auth && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      try {
        const methods = await fetchSignInMethodsForEmail(auth, clean);
        if (Array.isArray(methods) && methods.length > 0) {
          return { exists: true, allowNewRegistrations };
        }
      } catch {
        // Bỏ qua nếu Email Enumeration Protection hoặc operation-not-allowed
      }
    }

    // 4. Kiểm tra trong localStorage cache cục bộ
    const registered = safeJsonParse<any[]>(localStorage.getItem('kizuna_registered_users'), []);
    const existsLocal = registered.some(
      (u: any) => !u?.isDeleted && String(u?.email || '').trim().toLowerCase() === clean
    );

    return { exists: existsLocal, allowNewRegistrations };
  },

  /**
   * Tạo và gửi mã OTP qua email thực tế từ phongtt.23it@vku.udn.vn đến email người dùng
   * Không trả mã OTP về cho client UI hiển thị để đảm bảo tính bảo mật thực thụ
   */
  async sendRegistrationOtp(email: string, fullName: string): Promise<{ success: boolean; sender: string; message: string }> {
    const nameCheck = validateFullName(fullName);
    if (!nameCheck.isValid) {
      throw new Error(nameCheck.error || 'Họ và tên không hợp lệ.');
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) {
      throw new Error(emailCheck.error || 'Địa chỉ email không hợp lệ.');
    }

    const availability = await this.checkEmailAvailability(email);
    if (!availability.allowNewRegistrations) {
      throw new Error('Hệ thống hiện đang tạm đóng cổng đăng ký tài khoản mới. Vui lòng quay lại sau.');
    }
    if (availability.exists) {
      throw new Error('Địa chỉ email này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng email khác.');
    }

    const sender = OFFICIAL_SENDER_EMAIL;
    // Sinh mã ngẫu nhiên 6 chữ số
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // Hiệu lực 5 phút

    const otpData: PendingOtpData = {
      email: email.trim().toLowerCase(),
      code,
      sender,
      expiresAt
    };

    localStorage.setItem(OTP_STORAGE_KEY, JSON.stringify(otpData));

    // Thực hiện gửi email thực tế qua emailService (EmailJS hoặc Spring Boot SMTP)
    const emailResult = await emailService.sendOtpEmail({
      toEmail: email.trim(),
      toName: (nameCheck.normalized || fullName).trim(),
      otpCode: code
    });

    return { 
      success: true, 
      sender,
      message: emailResult.message 
    };
  },

  /**
   * Xác thực mã OTP người dùng nhập vào từ hộp thư email
   */
  verifyOtp(email: string, inputCode: string, consume = true): { valid: boolean; error?: string } {
    const raw = localStorage.getItem(OTP_STORAGE_KEY);
    if (!raw) {
      return { valid: false, error: 'Chưa có mã OTP nào được yêu cầu hoặc phiên đã hết hạn. Vui lòng bấm gửi lại mã.' };
    }

    try {
      const data: PendingOtpData = JSON.parse(raw);
      if (data.email !== email.trim().toLowerCase()) {
        return { valid: false, error: 'Email không khớp với phiên gửi mã OTP.' };
      }
      if (Date.now() > data.expiresAt) {
        return { valid: false, error: 'Mã OTP đã hết hiệu lực (quá 5 phút). Vui lòng yêu cầu gửi mã mới.' };
      }
      if (data.code !== inputCode.trim()) {
        return { valid: false, error: 'Mã OTP không chính xác. Vui lòng kiểm tra lại email.' };
      }

      if (consume) {
        localStorage.removeItem(OTP_STORAGE_KEY);
      }
      return { valid: true };
    } catch {
      return { valid: false, error: 'Lỗi xác thực mã OTP. Vui lòng thử lại.' };
    }
  },

  clearPendingOtp() {
    localStorage.removeItem(OTP_STORAGE_KEY);
  },

  /**
   * Đăng ký tài khoản mới (hỗ trợ Firebase Auth Email/Password và tự động fallback qua Backend /api/v1/auth/register + Custom Token)
   */
  async register(data: RegisterData): Promise<{ user: User; token: string }> {
    const nameCheck = validateFullName(data.fullName);
    if (!nameCheck.isValid) {
      throw new Error(nameCheck.error || 'Họ và tên không hợp lệ.');
    }
    const emailCheck = validateEmail(data.email);
    if (!emailCheck.isValid) {
      throw new Error(emailCheck.error || 'Địa chỉ email không hợp lệ.');
    }
    const pwdCheck = validatePassword(data.password || '');
    if (!pwdCheck.isValid) {
      throw new Error(pwdCheck.error || 'Mật khẩu chưa đáp ứng tiêu chuẩn bảo mật.');
    }

    const normalizedFullName = nameCheck.normalized || data.fullName.trim();
    const role: Role = data.role || 'ROLE_USER';
    const emailClean = data.email.trim().toLowerCase();

    const availability = await this.checkEmailAvailability(emailClean);
    if (!availability.allowNewRegistrations) {
      throw new Error('Hệ thống hiện đang tạm đóng cổng đăng ký tài khoản mới. Vui lòng quay lại sau.');
    }
    if (availability.exists) {
      throw new Error('Địa chỉ email này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng email khác.');
    }

    let username = data.username?.trim() || emailClean.split('@')[0];
    let userId = `usr_${Date.now().toString(36)}`;
    let authToken: string | null = null;
    let authProvider: 'firebase_email' | 'backend' | 'local' = 'local';
    let needsBackendRegister = false;

    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

    if (isFirebaseAuthReady && auth && isOnline) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, emailClean, data.password || '');
        userId = cred.user.uid;
        await updateProfile(cred.user, { displayName: normalizedFullName }).catch(() => {});
        const exchange = await requestBackendJwtFromFirebase(cred.user);
        if (exchange.forbiddenMessage) {
          await signOut(auth).catch(() => {});
          throw new Error(exchange.forbiddenMessage);
        }
        authToken = exchange.token;
        authProvider = 'firebase_email';
      } catch (fbErr: any) {
        const code = fbErr?.code || '';
        if (code === 'auth/email-already-in-use') {
          throw new Error('Địa chỉ email này đã được đăng ký. Vui lòng đăng nhập.');
        }
        if (code === 'auth/weak-password') {
          throw new Error('Mật khẩu chưa đủ mạnh (tối thiểu 8 ký tự).');
        }
        if (code === 'auth/invalid-email') {
          throw new Error('Địa chỉ email không hợp lệ.');
        }
        if (
          code === 'auth/operation-not-allowed' ||
          code === 'auth/configuration-not-found' ||
          code === 'auth/admin-restricted-operation'
        ) {
          // Email/Password provider chưa bật trên Firebase Console -> chuyển sang đăng ký chuẩn qua Backend + Custom Token
          needsBackendRegister = true;
        } else if (fbErr?.message && !code) {
          throw fbErr;
        } else {
          needsBackendRegister = true;
        }
      }
    } else {
      needsBackendRegister = isOnline;
    }

    if (needsBackendRegister && isOnline) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: normalizedFullName,
            email: emailClean,
            password: data.password || ''
          }),
          signal: AbortSignal.timeout(5000)
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          if (res.status === 400 || res.status === 403 || res.status === 409) {
            throw new Error(payload?.message || 'Không thể đăng ký tài khoản. Vui lòng kiểm tra lại thông tin.');
          }
        } else if (payload?.data) {
          const d = payload.data;
          if (d.userId) userId = d.userId;
          if (d.username) username = d.username;
          if (typeof d.token === 'string' && d.token.includes('.')) {
            localStorage.setItem(BACKEND_JWT_KEY, d.token);
            authToken = d.token;
          }
          if (typeof d.firebaseCustomToken === 'string' && isFirebaseAuthReady && auth) {
            try {
              await signInWithCustomToken(auth, d.firebaseCustomToken);
            } catch (ctErr) {
              console.warn('[Firebase Auth] Custom token sign-in after register skipped:', ctErr);
            }
          }
          authProvider = 'backend';
        }
      } catch (backendErr: any) {
        if (
          backendErr instanceof Error &&
          (backendErr.message.includes('đã được đăng ký') ||
            backendErr.message.includes('tạm đóng') ||
            backendErr.message.includes('Họ và tên') ||
            backendErr.message.includes('Mật khẩu') ||
            backendErr.message.includes('email'))
        ) {
          throw backendErr;
        }
        console.warn('[Auth] Backend /api/v1/auth/register unreachable, falling back to local/Firestore:', backendErr);
      }
    }

    const newUser: User = {
      id: userId,
      username,
      fullName: normalizedFullName,
      email: emailClean,
      role,
      activePoints: 0,
      totalXp: 0,
      currentStreak: 0,
      level: 'Tân binh',
      placementCompleted: false,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`
    };

    const hashedPassword = await hashPassword(data.password || 'kizuna123');

    try {
      if (db && authProvider !== 'backend') {
        await setDoc(doc(db, 'users', userId), {
          id: userId,
          username,
          fullName: normalizedFullName,
          email: emailClean,
          password: hashedPassword,
          authProvider,
          role,
          activePoints: 0,
          totalXp: 0,
          currentStreak: 0,
          level: 'Tân binh',
          placementCompleted: false,
          enabled: true,
          isDeleted: false,
          avatarUrl: newUser.avatarUrl,
          createdAt: new Date().toISOString()
        });
      }
    } catch (fsError) {
      console.warn('[Firestore] Không thể ghi vào Firestore, lưu trữ cục bộ:', fsError);
    }

    const registered = safeJsonParse<any[]>(localStorage.getItem('kizuna_registered_users'), []);
    const existingIdx = registered.findIndex(
      (u: any) => String(u?.email || '').trim().toLowerCase() === emailClean || u?.id === userId
    );
    const localRecord = { ...newUser, password: hashedPassword, isDeleted: false };
    if (existingIdx >= 0) {
      registered[existingIdx] = localRecord;
    } else {
      registered.push(localRecord);
    }
    localStorage.setItem('kizuna_registered_users', JSON.stringify(registered));

    const token = authToken || `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${btoa(
      JSON.stringify({ sub: emailClean, role, exp: Date.now() + 86400000 })
    )}.mock_signature_${Date.now()}`;

    this.clearPendingOtp();
    this.setSession(token, newUser);
    return { user: newUser, token };
  },

  /**
   * Đăng nhập qua Firebase Authentication (Email/Password) hoặc Backend Custom Token cho tài khoản legacy
   */
  async login(credentials: LoginCredentials): Promise<{ user: User; token: string }> {
    const emailInput = (credentials.email || credentials.username || '').trim().toLowerCase();
    const password = credentials.password || '';

    if (!emailInput) {
      throw new Error('Vui lòng nhập địa chỉ email.');
    }

    // 0. Ưu tiên Firebase Authentication Email/Password khi đang online, tự động fallback sang Backend JWT
    if (isFirebaseAuthReady && auth && emailInput.includes('@') && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      try {
        const cred = await signInWithEmailAndPassword(auth, emailInput, password);
        return await this.handleFirebaseUser(cred.user);
      } catch (fbErr: any) {
        const code = fbErr?.code || '';
        if (code === 'auth/too-many-requests') {
          throw new Error('Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.');
        }
        // Với tài khoản legacy hoặc khi Firebase Email/Password chưa bật -> xác thực qua Backend
        if (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
          const backendAuth = await requestBackendJwtLogin(emailInput, password);
          if (backendAuth.firebaseCustomToken && auth.currentUser) {
            return await this.handleFirebaseUser(auth.currentUser, emailInput);
          }
          if (backendAuth.token) {
            // Đảm bảo không giữ phiên Firebase Auth cũ của tài khoản khác
            if (auth.currentUser && auth.currentUser.email && auth.currentUser.email.trim().toLowerCase() !== emailInput) {
              await signOut(auth).catch(() => {});
            }
            const role: Role = normalizeRole(backendAuth.role);
            const username = backendAuth.username || emailInput.split('@')[0];
            const resolvedId = backendAuth.userId || (role === 'ROLE_ADMIN' && emailInput === 'banhbeothuy10@gmail.com' ? 'usr_admin_banhbeothuy10' : `usr_${username}`);
            const backendUser: User = {
              id: resolvedId,
              username,
              fullName: backendAuth.fullName || (role === 'ROLE_ADMIN' ? `${username} (Admin)` : username),
              email: backendAuth.email || (emailInput.includes('@') ? emailInput : `${username}@kizuna.com`),
              role,
              activePoints: role === 'ROLE_ADMIN' ? 9999 : 0,
              totalXp: role === 'ROLE_ADMIN' ? 15000 : 0,
              currentStreak: role === 'ROLE_ADMIN' ? 14 : 0,
              level: role === 'ROLE_ADMIN' ? 'N1' : 'Tân binh',
              placementCompleted: Boolean(backendAuth.placementCompleted || hasLocalPlacementCache(resolvedId)),
              avatarUrl: role === 'ROLE_ADMIN'
                ? 'https://api.dicebear.com/7.x/bottts/svg?seed=admin'
                : `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`
            };
            this.setSession(backendAuth.token, backendUser);
            return { user: backendUser, token: backendAuth.token };
          }
        }
      }
    }

    // 1. ƯU TIÊN 1: Tra cứu từ Firestore collection 'users' (chỉ khi đã có phiên Firebase Auth hoặc không dùng Firebase Auth)
    try {
      if (db && (!isFirebaseAuthReady || Boolean(auth?.currentUser))) {
        const usersRef = collection(db, 'users');
        let matchedDoc: any = null;
        let matchedDocId: string = '';

        // Cách 1: Truy vấn theo field 'email' chính xác (limit 1)
        const qEmail = query(usersRef, where('email', '==', emailInput), limit(1));
        const snapEmail = await getDocs(qEmail);
        if (!snapEmail.empty) {
          matchedDoc = snapEmail.docs[0].data();
          matchedDocId = snapEmail.docs[0].id;
        } else {
          // Cách 2: Truy vấn theo field 'username' (limit 1)
          const qUser = query(usersRef, where('username', '==', emailInput), limit(1));
          const snapUser = await getDocs(qUser);
          if (!snapUser.empty) {
            matchedDoc = snapUser.docs[0].data();
            matchedDocId = snapUser.docs[0].id;
          } else {
            // Cách 3: Tra cứu trực tiếp theo document ID (tối ưu 1 read)
            try {
              const directDoc = await getDoc(doc(db, 'users', emailInput));
              if (directDoc.exists()) {
                matchedDoc = directDoc.data();
                matchedDocId = directDoc.id;
              }
            } catch {
              // Bỏ qua lỗi truy cập trực tiếp ID
            }
          }
        }

        if (matchedDoc) {
          if (!matchedDoc.password) {
            throw createUseGoogleAuthError(emailInput);
          }
          const hashedInput = await hashPassword(password);
          const isMatch = (matchedDoc.password === hashedInput) || (matchedDoc.password === password);
          if (!isMatch) {
            throw new Error('Mật khẩu không chính xác.');
          }

          const role: Role = normalizeRole(matchedDoc.role);
          const user: User = {
            id: matchedDoc.id || matchedDocId,
            username: matchedDoc.username || emailInput.split('@')[0],
            fullName: matchedDoc.fullName || matchedDoc.username || 'Học viên KIZUNA',
            email: matchedDoc.email || emailInput,
            role,
            activePoints: typeof matchedDoc.activePoints === 'number' ? matchedDoc.activePoints : 0,
            totalXp: typeof matchedDoc.totalXp === 'number' ? matchedDoc.totalXp : 0,
            currentStreak: typeof matchedDoc.currentStreak === 'number' ? matchedDoc.currentStreak : 0,
            streakFreezes: typeof matchedDoc.streakFreezes === 'number' ? matchedDoc.streakFreezes : 0,
            weeklyActivePoints: typeof matchedDoc.weeklyActivePoints === 'number' ? matchedDoc.weeklyActivePoints : 0,
            weeklyPointsWeek: matchedDoc.weeklyPointsWeek,
            weeklyXp: typeof matchedDoc.weeklyXp === 'number' ? matchedDoc.weeklyXp : 0,
            weeklyXpWeek: matchedDoc.weeklyXpWeek,
            level: matchedDoc.level || 'Tân binh',
            placementVerified: matchedDoc.placementVerified,
            placementCompleted: isPlacementCompletedDoc(matchedDoc),
            placementScore: matchedDoc.placementScore,
            avatarUrl: matchedDoc.avatarUrl || (role === 'ROLE_ADMIN' ? 'https://api.dicebear.com/7.x/bottts/svg?seed=admin' : `https://api.dicebear.com/7.x/avataaars/svg?seed=${emailInput}`),
            lastActiveDate: matchedDoc.lastActiveDate,
            lastStudiedAt: matchedDoc.lastStudiedAt
          };

          // Tự động kiểm tra và cập nhật streak theo ngày thực tế ngay khi đăng nhập
          const streakRes = await this.checkAndUpdateDailyStreak(user);
          const finalUser = streakRes?.user || user;

          // Đồng bộ và cập nhật lại cache cục bộ kizuna_registered_users để không bao giờ bị lệch dữ liệu cũ
          try {
            const registeredUsers = safeJsonParse<any[]>(localStorage.getItem('kizuna_registered_users'), []);
            const idx = registeredUsers.findIndex((u: any) => 
              u.email?.toLowerCase() === emailInput || u.id === finalUser.id
            );
            if (idx >= 0) {
              registeredUsers[idx] = { ...registeredUsers[idx], ...finalUser, role, password: matchedDoc.password || hashedInput };
            } else {
              registeredUsers.push({ ...finalUser, role, password: matchedDoc.password || hashedInput });
            }
            localStorage.setItem('kizuna_registered_users', JSON.stringify(registeredUsers));
          } catch {
            // bỏ qua lỗi storage
          }

          const backendAuth = await requestBackendJwtLogin(emailInput, password);
          const token = backendAuth.token || `token_fs_${Date.now()}_${finalUser.id}`;
          this.setSession(token, finalUser);
          return { user: finalUser, token };
        }
      }
    } catch (e: any) {
      if (e.message === 'Mật khẩu không chính xác.' || e?.code === 'USE_GOOGLE_AUTH') throw e;
      console.warn('[Firestore Auth] Lỗi tìm kiếm Firestore:', e);
    }

    // 2. Tài khoản quản trị viên hệ thống mặc định (Fallback)
    if (
      (emailInput === 'banhbeothuy10@gmail.com' || emailInput === 'admin@kizuna.com' || emailInput === 'phongtt.23it@vku.udn.vn' || emailInput === 'admin') &&
      password === 'admin123'
    ) {
      const adminUser: User = {
        id: 'usr_admin_banhbeothuy10',
        username: 'banhbeothuy10',
        fullName: 'Thúy Trần (Admin)',
        email: 'banhbeothuy10@gmail.com',
        role: 'ROLE_ADMIN',
        activePoints: 9999,
        totalXp: 15000,
        currentStreak: 14,
        level: 'N1',
        avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=admin'
      };
      const backendAuth = await requestBackendJwtLogin(emailInput, password);
      const token = backendAuth.token || `token_admin_${Date.now()}`;
      this.setSession(token, adminUser);
      return { user: adminUser, token };
    }

    // 2b. Xác thực trực tiếp qua Spring Boot Backend (/api/v1/auth/login) khi online
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      const backendAuth = await requestBackendJwtLogin(emailInput, password);
      if (backendAuth.token) {
        const role: Role = normalizeRole(backendAuth.role);
        const username = backendAuth.username || emailInput.split('@')[0];
        const backendUser: User = {
          id: `usr_${username}`,
          username,
          fullName: role === 'ROLE_ADMIN' ? `${username} (Admin)` : username,
          email: emailInput.includes('@') ? emailInput : `${username}@kizuna.com`,
          role,
          activePoints: 0,
          totalXp: 0,
          currentStreak: 0,
          level: role === 'ROLE_ADMIN' ? 'N1' : 'Tân binh',
          avatarUrl: role === 'ROLE_ADMIN'
            ? 'https://api.dicebear.com/7.x/bottts/svg?seed=admin'
            : `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`
        };
        this.setSession(backendAuth.token, backendUser);
        return { user: backendUser, token: backendAuth.token };
      }
    }

    // 3. Fallback bộ nhớ ngoại tuyến (Local Storage) khi không kết nối được Firestore
    const registeredUsers = safeJsonParse<any[]>(localStorage.getItem('kizuna_registered_users'), []);
    const found = registeredUsers.find((u: any) => 
      u.email?.toLowerCase() === emailInput || u.username?.toLowerCase() === emailInput
    );

    if (found) {
      if (!found.password) {
        throw createUseGoogleAuthError(emailInput);
      }
      const hashedInput = await hashPassword(password);
      const isMatch = (found.password === hashedInput) || (found.password === password);
      if (!isMatch) {
        throw new Error('Mật khẩu không chính xác.');
      }
      const role: Role = normalizeRole(found.role);
      const user: User = {
        id: found.id || `usr_${Date.now()}`,
        username: found.username || emailInput.split('@')[0],
        fullName: found.fullName || found.username,
        email: found.email || emailInput,
        role,
        activePoints: found.activePoints || 0,
        totalXp: found.totalXp || 0,
        currentStreak: found.currentStreak || 0,
        streakFreezes: found.streakFreezes || 0,
        weeklyActivePoints: found.weeklyActivePoints || 0,
        weeklyPointsWeek: found.weeklyPointsWeek,
        weeklyXp: found.weeklyXp || 0,
        weeklyXpWeek: found.weeklyXpWeek,
        level: found.level || 'Tân binh',
        avatarUrl: found.avatarUrl || (role === 'ROLE_ADMIN' ? 'https://api.dicebear.com/7.x/bottts/svg?seed=admin' : `https://api.dicebear.com/7.x/avataaars/svg?seed=${emailInput}`),
        lastActiveDate: found.lastActiveDate,
        lastStudiedAt: found.lastStudiedAt
      };
      const streakRes = await this.checkAndUpdateDailyStreak(user);
      const finalUser = streakRes?.user || user;
      const token = `token_offline_${Date.now()}_${finalUser.id}`;
      this.setSession(token, finalUser);
      return { user: finalUser, token };
    }

    throw new Error('Tài khoản với email này chưa được đăng ký hoặc thông tin không hợp lệ.');
  },

  /**
   * Đồng bộ dữ liệu và quyền (role) người dùng mới nhất từ Firestore
   */
  async syncUserFromFirestore(emailOrId: string, force = false): Promise<User | null> {
    if (!db || !emailOrId) return null;
    if (isFirebaseAuthReady && (!auth || !auth.currentUser)) {
      return null;
    }

    // Giảm tần suất đọc Firestore: Nếu vừa sync trong vòng 5 phút và đã có thông tin phiên, tái sử dụng currentUser
    const LAST_SYNC_KEY = 'kizuna_last_user_sync';
    const lastSyncTime = parseInt(sessionStorage.getItem(LAST_SYNC_KEY) || '0', 10);
    const currentUser = this.getCurrentUser();
    if (!force && currentUser && (Date.now() - lastSyncTime < 5 * 60 * 1000)) {
      return currentUser;
    }

    try {
      const clean = emailOrId.trim().toLowerCase();
      const usersRef = collection(db, 'users');
      let matchedDoc: any = null;
      let matchedDocId: string = '';

      // Thử 1: Tra cứu trực tiếp theo document ID (chỉ tốn 1 read)
      try {
        const directDoc = await getDoc(doc(db, 'users', emailOrId));
        if (directDoc.exists()) {
          matchedDoc = directDoc.data();
          matchedDocId = directDoc.id;
        }
      } catch {
        // Tiếp tục kiểm tra query
      }

      // Thử 2: Query theo email chính xác có limit(1)
      if (!matchedDoc) {
        const qEmail = query(usersRef, where('email', '==', clean), limit(1));
        const snapEmail = await getDocs(qEmail);
        if (!snapEmail.empty) {
          matchedDoc = snapEmail.docs[0].data();
          matchedDocId = snapEmail.docs[0].id;
        }
      }

      // Thử 3: Query theo username có limit(1)
      if (!matchedDoc) {
        const qUser = query(usersRef, where('username', '==', clean), limit(1));
        const snapUser = await getDocs(qUser);
        if (!snapUser.empty) {
          matchedDoc = snapUser.docs[0].data();
          matchedDocId = snapUser.docs[0].id;
        }
      }

      if (matchedDoc) {
        sessionStorage.setItem(LAST_SYNC_KEY, Date.now().toString());
        const role = normalizeRole(matchedDoc.role);
        const currentUser = this.getCurrentUser();
        const updatedUser: User = {
          id: matchedDoc.id || matchedDocId,
          username: matchedDoc.username || (currentUser?.username ?? clean.split('@')[0]),
          fullName: matchedDoc.fullName || (currentUser?.fullName ?? 'Học viên KIZUNA'),
          email: matchedDoc.email || clean,
          role,
          activePoints: typeof matchedDoc.activePoints === 'number' ? matchedDoc.activePoints : (currentUser?.activePoints ?? 0),
          totalXp: typeof matchedDoc.totalXp === 'number' ? matchedDoc.totalXp : (currentUser?.totalXp ?? 0),
          currentStreak: typeof matchedDoc.currentStreak === 'number' ? matchedDoc.currentStreak : (currentUser?.currentStreak ?? 0),
          streakFreezes: typeof matchedDoc.streakFreezes === 'number' ? matchedDoc.streakFreezes : (currentUser?.streakFreezes ?? 0),
          weeklyActivePoints: typeof matchedDoc.weeklyActivePoints === 'number' ? matchedDoc.weeklyActivePoints : (currentUser?.weeklyActivePoints ?? 0),
          weeklyPointsWeek: matchedDoc.weeklyPointsWeek || currentUser?.weeklyPointsWeek,
          weeklyXp: typeof matchedDoc.weeklyXp === 'number' ? matchedDoc.weeklyXp : (currentUser?.weeklyXp ?? 0),
          weeklyXpWeek: matchedDoc.weeklyXpWeek || currentUser?.weeklyXpWeek,
          level: matchedDoc.level || (currentUser?.level ?? 'Tân binh'),
          placementVerified: matchedDoc.placementVerified ?? currentUser?.placementVerified,
          placementCompleted: isPlacementCompletedDoc(matchedDoc) || Boolean(currentUser?.placementCompleted) || hasLocalPlacementCache(matchedDoc.id || matchedDocId),
          placementScore: matchedDoc.placementScore ?? currentUser?.placementScore,
          avatarUrl: matchedDoc.avatarUrl || (currentUser?.avatarUrl ?? (role === 'ROLE_ADMIN' ? 'https://api.dicebear.com/7.x/bottts/svg?seed=admin' : `https://api.dicebear.com/7.x/avataaars/svg?seed=${clean}`)),
          lastActiveDate: matchedDoc.lastActiveDate || currentUser?.lastActiveDate,
          lastStudiedAt: matchedDoc.lastStudiedAt || currentUser?.lastStudiedAt
        };
        const streakRes = await this.checkAndUpdateDailyStreak(updatedUser);
        const finalUser = streakRes?.user || updatedUser;
        const token = this.getToken() || `token_${Date.now()}`;
        this.setSession(token, finalUser);
        return finalUser;
      }
    } catch (e) {
      console.warn('[Firestore Sync] Lỗi đồng bộ user từ Firestore:', e);
    }
    return null;
  },

  /**
   * Khởi tạo GoogleAuth native nếu đang chạy trong môi trường Capacitor Native (Android / iOS)
   */
  initGoogleAuthNative() {
    if (typeof window === 'undefined') return;
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('GoogleAuth')) {
      try {
        GoogleAuth.initialize({
          clientId: '657175691442-eeqc6uhf4a8hl4m27oat1pmghk99df0b.apps.googleusercontent.com',
          scopes: ['profile', 'email'],
          grantOfflineAccess: false
        });
      } catch (err) {
        console.warn('[GoogleAuth Native] Init warning:', err);
      }
    }
  },

  /**
   * Đồng bộ và quản lý phiên làm việc người dùng Firebase với Firestore
   */
  async handleFirebaseUser(fbUser: any, fallbackEmail?: string): Promise<{ user: User; token: string }> {
    const providerEmail = Array.isArray(fbUser?.providerData)
      ? fbUser.providerData.find((p: any) => typeof p?.email === 'string' && p.email.trim())?.email
      : undefined;
    const resolvedEmail = (fbUser?.email || providerEmail || fallbackEmail || '').trim().toLowerCase();
    if (!fbUser || !resolvedEmail) {
      throw new Error('Không thể lấy thông tin email từ tài khoản của bạn. Vui lòng thử lại hoặc đăng nhập bằng email.');
    }

    const emailClean = resolvedEmail;
    const displayName = fbUser.displayName?.trim() || emailClean.split('@')[0];
    const photoURL = fbUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${emailClean}`;
    const isAdmin = isAdminEmail(emailClean);

    // Exchange Firebase ID token first so a manual account logging in via Google switches to its canonical UID.
    const exchangeRes = await requestBackendJwtFromFirebase(fbUser);
    if (exchangeRes.forbiddenMessage) {
      if (auth) {
        await signOut(auth).catch(() => {});
      }
      throw new Error(exchangeRes.forbiddenMessage);
    }
    if (exchangeRes.firebaseCustomToken && isFirebaseAuthReady && auth) {
      try {
        await signInWithCustomToken(auth, exchangeRes.firebaseCustomToken);
      } catch (e) {
        console.warn('[Firebase Auth] Canonical custom token sign-in skipped:', e);
      }
    }

    let matchedDoc: any = null;
    let matchedDocId: string = '';

    // 1. Kiểm tra tài khoản trong Firestore 'users' (ưu tiên đọc trực tiếp canonical UID từ backend để khớp isOwner)
    if (db) {
      try {
        const preferredUid = exchangeRes.userId || fbUser.uid;
        if (preferredUid) {
          try {
            const directDoc = await getDoc(doc(db, 'users', preferredUid));
            if (directDoc.exists()) {
              matchedDoc = directDoc.data();
              matchedDocId = directDoc.id;
            }
          } catch {
            // tiếp tục thử truy vấn theo email nếu cần
          }
        }
        if (!matchedDoc) {
          const usersRef = collection(db, 'users');
          const qEmail = query(usersRef, where('email', '==', emailClean), limit(1));
          const snapEmail = await getDocs(qEmail);
          if (!snapEmail.empty) {
            matchedDoc = snapEmail.docs[0].data();
            matchedDocId = snapEmail.docs[0].id;
          }
        }
      } catch (dbErr) {
        console.warn('[Firestore Google Auth] Lỗi tra cứu tài khoản trong Firestore:', dbErr);
      }
    }

    let appUser: User;

    if (matchedDoc) {
      // Đã có tài khoản: Giữ nguyên toàn bộ tiến độ học tập (XP, Điểm, Streak, Cấp độ)
      const role: Role = isAdmin ? 'ROLE_ADMIN' : normalizeRole(matchedDoc.role);
        const resolvedUserId = matchedDoc.id || matchedDocId || fbUser.uid;
        const placementDone = Boolean(
          isPlacementCompletedDoc(matchedDoc) ||
          exchangeRes.placementCompleted ||
          hasLocalPlacementCache(resolvedUserId)
        );
        appUser = {
          id: resolvedUserId,
          username: matchedDoc.username || emailClean.split('@')[0],
          fullName: matchedDoc.fullName || displayName,
          email: matchedDoc.email || emailClean,
          role,
          activePoints: typeof matchedDoc.activePoints === 'number' ? matchedDoc.activePoints : 0,
          totalXp: typeof matchedDoc.totalXp === 'number' ? matchedDoc.totalXp : 0,
          currentStreak: typeof matchedDoc.currentStreak === 'number' ? matchedDoc.currentStreak : 0,
          streakFreezes: typeof matchedDoc.streakFreezes === 'number' ? matchedDoc.streakFreezes : 0,
          weeklyActivePoints: typeof matchedDoc.weeklyActivePoints === 'number' ? matchedDoc.weeklyActivePoints : 0,
          weeklyPointsWeek: matchedDoc.weeklyPointsWeek,
          weeklyXp: typeof matchedDoc.weeklyXp === 'number' ? matchedDoc.weeklyXp : 0,
          weeklyXpWeek: matchedDoc.weeklyXpWeek,
          level: matchedDoc.level || 'Tân binh',
          placementVerified: matchedDoc.placementVerified,
          placementCompleted: placementDone,
          placementScore: matchedDoc.placementScore,
          avatarUrl: matchedDoc.avatarUrl || photoURL,
          lastActiveDate: matchedDoc.lastActiveDate,
          lastStudiedAt: matchedDoc.lastStudiedAt
        };

        const streakRes = await this.checkAndUpdateDailyStreak(appUser);
        if (streakRes?.user) {
          appUser = streakRes.user;
        }

        // Heal placementCompleted & avatarUrl on Firestore if missing
        if (db && matchedDocId && (!matchedDoc.avatarUrl || (placementDone && !matchedDoc.placementCompleted))) {
          try {
            const patch: Record<string, any> = {};
            if (!matchedDoc.avatarUrl) {
              patch.authProvider = matchedDoc.password ? 'google_linked' : 'google';
              patch.avatarUrl = photoURL;
            }
            if (placementDone && !matchedDoc.placementCompleted) {
              patch.placementCompleted = true;
            }
            await updateDoc(doc(db, 'users', matchedDocId), patch);
          } catch (uErr) {
            console.warn('[Firestore] Lỗi cập nhật thông tin cho Google user:', uErr);
          }
        }
    } else {
      // Người dùng mới: Kiểm tra cổng đăng ký mới có đang mở không (trừ tài khoản Admin)
      if (!isAdmin) {
        const sysStatus = await fetchPublicSystemStatus();
        if (!sysStatus.allowNewRegistrations) {
          if (auth) {
            await signOut(auth).catch(() => {});
          }
          throw new Error('Hệ thống hiện đang tạm đóng cổng đăng ký tài khoản mới. Chỉ tài khoản đã tồn tại mới có thể đăng nhập.');
        }
      }

      // Khởi tạo tài khoản với currentStreak = 0 (chỉ cộng khi làm bài tập)
      const role: Role = isAdmin ? 'ROLE_ADMIN' : 'ROLE_USER';
      const userId = fbUser.uid || `usr_g_${Date.now().toString(36)}`;
      const username = emailClean.split('@')[0];

      appUser = {
        id: userId,
        username,
        fullName: displayName,
        email: emailClean,
        role,
        activePoints: 0,
        totalXp: 0,
        currentStreak: 0,
        level: 'Tân binh',
        placementCompleted: false,
        avatarUrl: photoURL
      };

      if (db) {
        try {
          await setDoc(doc(db, 'users', userId), {
            id: userId,
            username,
            fullName: displayName,
            email: emailClean,
            role,
            activePoints: 0,
            totalXp: 0,
            currentStreak: 0,
            level: 'Tân binh',
            placementCompleted: false,
            enabled: true,
            isDeleted: false,
            avatarUrl: photoURL,
            authProvider: 'google',
            createdAt: new Date().toISOString()
          });
          console.log(`[Firestore] Đã tạo tài khoản Google mới (${emailClean}) thành công.`);
        } catch (setErr) {
          console.warn('[Firestore] Lỗi tạo tài khoản Google mới trong Firestore:', setErr);
        }
      }
    }

    // Đồng bộ vào Local Storage kizuna_registered_users
    try {
      const registeredUsers = safeJsonParse<any[]>(localStorage.getItem('kizuna_registered_users'), []);
      const idx = registeredUsers.findIndex((u: any) =>
        u.email?.toLowerCase() === emailClean || u.id === appUser.id
      );
      if (idx >= 0) {
        registeredUsers[idx] = { ...registeredUsers[idx], ...appUser };
      } else {
        registeredUsers.push({ ...appUser, authProvider: 'google' });
      }
      localStorage.setItem('kizuna_registered_users', JSON.stringify(registeredUsers));
    } catch {
      // bỏ qua lỗi storage
    }

    const token = exchangeRes.token || `token_google_${Date.now()}_${appUser.id}`;
    this.setSession(token, appUser);
    window.dispatchEvent(new Event('kizuna_user_updated'));
    return { user: appUser, token };
  },

  /**
   * Đăng nhập hoặc đăng ký nhanh bằng tài khoản Google
   * - Trên ứng dụng di động (Android APK / Capacitor): Sử dụng native Google Play Services dialog trực tiếp trong app
   * - Trên trình duyệt Web máy tính / điện thoại: Sử dụng Firebase Popup / Redirect
   */
  async loginWithGoogle(loginHint?: string): Promise<{ user: User; token: string }> {
    if (!auth) {
      throw new Error('Hệ thống Firebase Authentication chưa được khởi tạo. Vui lòng kiểm tra lại cấu hình.');
    }

    // 1. Nếu đang chạy trong Native App (Capacitor Android / iOS)
    if (Capacitor.isNativePlatform()) {
      if (Capacitor.isPluginAvailable('GoogleAuth')) {
        try {
          this.initGoogleAuthNative();
          const googleUser = await GoogleAuth.signIn();
          const idToken = googleUser.authentication?.idToken || (googleUser as any).idToken;
          if (!idToken) {
            throw new Error('Không thể nhận diện mã xác thực Google từ ứng dụng.');
          }
          const credential = GoogleAuthProvider.credential(idToken);
          const result = await signInWithCredential(auth, credential);
          return await this.handleFirebaseUser(result.user);
        } catch (nativeErr: any) {
          console.warn('[GoogleAuth Native] Error:', nativeErr);
          const msg = nativeErr?.message || '';
          const code = (nativeErr?.code ?? '').toString();
          if (msg.includes('12501') || msg.includes('cancelled') || code === '12501') {
            throw new Error('Bạn đã hủy thao tác đăng nhập Google.');
          }
          if (code === '10' || msg.includes('10') || msg.includes('DEVELOPER_ERROR') || msg.toLowerCase().includes('something went wrong')) {
            throw new Error('Lỗi xác thực Google (DEVELOPER_ERROR). Vui lòng: 1) Đợi 5-10 phút để Google cập nhật mã SHA-1 vừa thêm; 2) Đảm bảo Firebase Console đã chọn "Email hỗ trợ dự án" (Support email).');
          }
          if (code === '12500' || msg.includes('12500')) {
            throw new Error('Lỗi xác thực Google (Code 12500). Vui lòng thử lại sau vài phút hoặc kiểm tra tài khoản Google trên thiết bị.');
          }
          throw new Error(msg || 'Đăng nhập Google trên ứng dụng di động thất bại. Vui lòng thử lại.');
        }
      } else {
        throw new Error('Phiên bản APK trên máy bạn chưa hỗ trợ Google Sign-In trực tiếp. Vui lòng cập nhật bản APK mới nhất hoặc đăng nhập bằng Email / Mật khẩu.');
      }
    }

    // 2. Chạy trên trình duyệt Web (Desktop / Mobile Web)
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({
      prompt: 'select_account',
      ...(loginHint && loginHint.includes('@') ? { login_hint: loginHint.trim().toLowerCase() } : {})
    });

    let fbUser: any = null;
    try {
      const result = await signInWithPopup(auth, provider);
      fbUser = result.user;
    } catch (authErr: any) {
      console.warn('[Firebase Auth Google] Error:', authErr);
      const code = authErr?.code || '';
      if (code === 'auth/configuration-not-found') {
        throw new Error('Dịch vụ Authentication hoặc phương thức Google chưa được bật trên Firebase Console (Lỗi: auth/configuration-not-found). Vui lòng vào Firebase Console > Authentication > Sign-in method và bật Google.');
      }
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.');
      }
      if (code === 'auth/popup-blocked') {
        // Nếu trình duyệt di động chặn popup, thử dùng signInWithRedirect
        try {
          await signInWithRedirect(auth, provider);
          return new Promise(() => {}); // Chờ điều hướng
        } catch (redirErr: any) {
          throw new Error('Trình duyệt đã chặn cửa sổ Popup. Vui lòng cho phép popup để đăng nhập bằng Google.');
        }
      }
      if (code === 'auth/cancelled-popup-request') {
        throw new Error('Yêu cầu đăng nhập đã bị hủy.');
      }
      if (code === 'auth/unauthorized-domain') {
        throw new Error('Tên miền hiện tại chưa được cấp quyền trên Firebase Auth console (Authorized Domains). Vui lòng thêm tên miền vào Firebase Console > Authentication > Settings.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw new Error('Phương thức đăng nhập Google chưa được kích hoạt trên Firebase.');
      }
      throw new Error(authErr?.message || 'Đăng nhập Google thất bại. Vui lòng thử lại.');
    }

    return await this.handleFirebaseUser(fbUser);
  },

  /**
   * Kiểm tra kết quả redirect đăng nhập Google (dành cho Web Mobile nếu dùng signInWithRedirect)
   */
  async checkRedirectResult(): Promise<User | null> {
    if (!auth || Capacitor.isNativePlatform()) return null;
    try {
      const result = await getRedirectResult(auth);
      if (result && result.user) {
        const { user } = await this.handleFirebaseUser(result.user);
        return user;
      }
    } catch (err) {
      console.warn('[Firebase Auth Redirect] Error checking redirect result:', err);
    }
    return null;
  },

  logout() {
    this.clearSession();
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('GoogleAuth')) {
      try {
        GoogleAuth.signOut().catch(() => {});
      } catch {}
    }
    if (auth) {
      signOut(auth).catch(() => {});
    }
  }
};

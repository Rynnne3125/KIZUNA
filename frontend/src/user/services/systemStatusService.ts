import { db, firebaseConfig } from '../../config/firebase';
import { doc, getDoc } from 'firebase/firestore';

export interface PublicSystemStatus {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowNewRegistrations: boolean;
  aiSenseiEnabled: boolean;
  updatedAt?: string;
}

export const DEFAULT_PUBLIC_SYSTEM_STATUS: PublicSystemStatus = {
  maintenanceMode: false,
  maintenanceMessage:
    'Hệ thống KIZUNA đang được bảo trì và cập nhật nội dung giáo trình. Vui lòng quay lại sau ít phút.',
  allowNewRegistrations: true,
  aiSenseiEnabled: true
};

export const LOCAL_SYSTEM_SETTINGS_KEY = 'kizuna_system_settings';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

const isFirestoreUsable = Boolean(
  db &&
    firebaseConfig?.apiKey &&
    firebaseConfig.apiKey !== 'dummy_api_key_for_ui_testing' &&
    firebaseConfig.apiKey !== 'your_firebase_api_key_here'
);

function parseTimestampMs(raw?: string | null): number {
  if (!raw) return 0;
  const ms = Date.parse(String(raw));
  return Number.isNaN(ms) ? 0 : ms;
}

function readLocalSettings(): PublicSystemStatus | null {
  try {
    const raw = localStorage.getItem(LOCAL_SYSTEM_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      maintenanceMode: Boolean(parsed.maintenanceMode),
      maintenanceMessage: parsed.maintenanceMessage || DEFAULT_PUBLIC_SYSTEM_STATUS.maintenanceMessage,
      allowNewRegistrations: parsed.allowNewRegistrations !== false,
      aiSenseiEnabled: parsed.aiSenseiEnabled !== false,
      updatedAt: parsed.updatedAt
    };
  } catch {
    return null;
  }
}

function normalizeStatus(raw: any): PublicSystemStatus {
  return {
    maintenanceMode: Boolean(raw?.maintenanceMode),
    maintenanceMessage: raw?.maintenanceMessage || DEFAULT_PUBLIC_SYSTEM_STATUS.maintenanceMessage,
    allowNewRegistrations: raw?.allowNewRegistrations !== false,
    aiSenseiEnabled: raw?.aiSenseiEnabled !== false,
    updatedAt: raw?.updatedAt
  };
}

/**
 * Fetches global system toggles (maintenanceMode, allowNewRegistrations, aiSenseiEnabled)
 * from Spring Boot `/api/v1/system/status`, falling back to Firestore `system_config/settings`
 * and localStorage (always preferring the newest `updatedAt` when falling back).
 */
export async function fetchPublicSystemStatus(): Promise<PublicSystemStatus> {
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!isOffline) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/system/status`, {
        signal: AbortSignal.timeout(3000)
      });
      if (res.ok) {
        const json = await res.json();
        const data = json?.data;
        if (data && typeof data.maintenanceMode === 'boolean') {
          const normalized = normalizeStatus(data);
          try {
            localStorage.setItem(LOCAL_SYSTEM_SETTINGS_KEY, JSON.stringify(normalized));
          } catch {}
          return normalized;
        }
      }
    } catch {
      // Backend unreachable; fall back to Firestore + localStorage
    }
  }

  let fsStatus: PublicSystemStatus | null = null;
  if (!isOffline && isFirestoreUsable && db) {
    try {
      const snap = await getDoc(doc(db, 'system_config', 'settings'));
      if (snap.exists()) {
        fsStatus = normalizeStatus(snap.data());
      }
    } catch {
      // Ignore Firestore read errors
    }
  }

  const localStatus = readLocalSettings();

  if (fsStatus && localStatus) {
    const fsTime = parseTimestampMs(fsStatus.updatedAt);
    const localTime = parseTimestampMs(localStatus.updatedAt);
    return localTime > fsTime ? localStatus : fsStatus;
  }

  return fsStatus || localStatus || DEFAULT_PUBLIC_SYSTEM_STATUS;
}

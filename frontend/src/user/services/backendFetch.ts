import { authService } from './authService';

/**
 * Fetch wrapper for Spring Boot endpoints authenticated by KIZUNA Backend JWT.
 * Ensures a valid JWT before sending and retries once after force-refreshing from Firebase Auth on HTTP 401.
 */
export async function fetchWithBackendJwt(url: string, init: RequestInit = {}): Promise<Response> {
  const jwt = (await authService.ensureBackendJwt()) || authService.getBackendJwt();
  const buildHeaders = (token: string | null): Headers => {
    const headers = new Headers(init.headers);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    } else {
      headers.delete('Authorization');
    }
    return headers;
  };

  let res = await fetch(url, { ...init, headers: buildHeaders(jwt) });
  if (res.status === 401) {
    const refreshed = await authService.ensureBackendJwt({ forceRefresh: true });
    if (refreshed) {
      // Retry even if token text matches because firebase-exchange also re-hydrates backend RAM after restart.
      res = await fetch(url, { ...init, headers: buildHeaders(refreshed) });
    }
  }
  return res;
}

export function formatBackendErrorMessage(
  err: unknown,
  authMessage: string,
  featureLabel: string
): string {
  const msg = err instanceof Error ? err.message : '';
  if (msg.includes('HTTP 401')) {
    return authMessage;
  }
  if (msg.includes('HTTP 403')) {
    return `Tài khoản hiện không có quyền truy cập ${featureLabel} (HTTP 403).`;
  }
  if (msg.includes('HTTP 404')) {
    return `Không tìm thấy API ${featureLabel} trên máy chủ (HTTP 404). Vui lòng kiểm tra phiên bản Backend đang chạy.`;
  }
  if (/HTTP 5\d\d/.test(msg)) {
    return `Máy chủ gặp lỗi khi xử lý ${featureLabel} (${msg}). Vui lòng thử lại sau.`;
  }
  return `Không thể kết nối máy chủ để tải ${featureLabel}. Vui lòng kiểm tra mạng hoặc Backend.`;
}

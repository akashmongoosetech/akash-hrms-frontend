import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const API = axios.create({
  baseURL: (import.meta as any).env.VITE_API_URL || 'http://localhost:5000',
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---------------------------------------------------------------------------
// Global session-expiry handling with automatic token refresh
// ---------------------------------------------------------------------------
// `ProtectedRoute` only checks that a token EXISTS, never whether it is still
// valid. So an expired token keeps rendering a fully "logged in" UI while
// every request fails — a stale tab then retries forever (the repeated
// "JWT verification error: jwt expired" lines in the server log).
//
// A 401 is never transient (unlike 5xx / network failures), so treating it as
// "this session is gone" is safe. Two things make it non-destructive:
//
//   1. Credential flows are excluded. /auth/login etc. return 401 for a WRONG
//      PASSWORD — that is a form error the page already displays, not a
//      session death. Logging out there would swallow the user's error message.
//   2. Teardown is delegated to a handler registered by Layout, which stops
//      location tracking BEFORE the token is cleared (the stop calls need a
//      valid Authorization header) and then navigates in-app.
//
// `sessionExpiredFired` makes the whole thing idempotent: a page mount fires
// dozens of requests at once and only the first 401 may tear the session down.
// ---------------------------------------------------------------------------

/** Set by the teardown so LoginPage can explain WHY the user was logged out
 *  (the message has to survive the redirect, so it cannot be a toast). */
export const SESSION_EXPIRED_FLAG = 'sessionExpired';

/** Endpoints whose 401 means "wrong credentials", never "session expired". */
const CREDENTIAL_ENDPOINTS = [
  '/auth/login',
  '/auth/signup',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/refresh-token',
];

type SessionExpiredHandler = () => void | Promise<void>;

let sessionExpiredHandler: SessionExpiredHandler | null = null;
let sessionExpiredFired = false;
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: Error) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });
  failedQueue = [];
};

/** Layout registers the teardown (stop tracking -> clear -> navigate). */
export const setSessionExpiredHandler = (handler: SessionExpiredHandler | null) => {
  sessionExpiredHandler = handler;
};

/** Re-arm the guard once per authenticated mount (called by Layout). */
export const resetSessionExpiredGuard = () => {
  sessionExpiredFired = false;
};

const clearStoredSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('role');
  localStorage.removeItem('userId');
  localStorage.removeItem('userName');
};

const refreshAccessToken = async (): Promise<string> => {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) throw new Error('No refresh token available');

  try {
    const apiBase = ((import.meta as any).env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');
    const response = await axios.post(
      `${apiBase}/api/auth/refresh-token`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json' } }
    );

    const { token, refreshToken: newRefreshToken } = response.data;
    localStorage.setItem('token', token);
    localStorage.setItem('refreshToken', newRefreshToken);
    return token;
  } catch (err) {
    clearStoredSession();
    throw err;
  }
};

API.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isCredentialFlow = CREDENTIAL_ENDPOINTS.some((path) => url.includes(path));

    // Handle 401 errors with automatic token refresh. When there is no
    // stored token at all (e.g. a guest joining a meeting via link), a 401
    // is an expected guest-mode response — never refresh or tear down.
    const hasStoredToken = !!(localStorage.getItem('token') || localStorage.getItem('refreshToken'));
    if (status === 401 && !isCredentialFlow && hasStoredToken) {
      const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

      // If this is a retry after refresh, don't try again
      if (originalRequest._retry) {
        if (!sessionExpiredFired) {
          sessionExpiredFired = true;
          try {
            if (sessionExpiredHandler) {
              await sessionExpiredHandler();
            } else {
              clearStoredSession();
              sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1');
              window.location.assign('/login');
            }
          } catch (err) {
            console.error('Session-expiry handling failed:', err);
            clearStoredSession();
            window.location.assign('/login');
          }
        }
        return Promise.reject(error);
      }

      // If already refreshing, queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return API(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      // Start refreshing
      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newToken = await refreshAccessToken();
        processQueue(null, newToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return API(originalRequest);
      } catch (err) {
        processQueue(err as Error, null);
        if (!sessionExpiredFired) {
          sessionExpiredFired = true;
          try {
            if (sessionExpiredHandler) {
              await sessionExpiredHandler();
            } else {
              clearStoredSession();
              sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1');
              window.location.assign('/login');
            }
          } catch (handlerErr) {
            console.error('Session-expiry handling failed:', handlerErr);
            clearStoredSession();
            window.location.assign('/login');
          }
        }
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    // Preserve the original error so callers' own catch blocks still run
    // (LoginPage relies on err.response.data.message for bad credentials).
    return Promise.reject(error);
  }
);

export default API;

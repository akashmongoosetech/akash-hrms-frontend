import axios, { AxiosError } from 'axios';

const API = axios.create({
  baseURL: (import.meta as any).env.VITE_API_URL || 'http://localhost:5000',
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---------------------------------------------------------------------------
// Global session-expiry handling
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
];

type SessionExpiredHandler = () => void | Promise<void>;

let sessionExpiredHandler: SessionExpiredHandler | null = null;
let sessionExpiredFired = false;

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
  localStorage.removeItem('role');
  localStorage.removeItem('userId');
  localStorage.removeItem('userName');
};

API.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isCredentialFlow = CREDENTIAL_ENDPOINTS.some((path) => url.includes(path));

    if (status === 401 && !isCredentialFlow && !sessionExpiredFired) {
      // Arm the guard FIRST so the other in-flight 401s fall straight through.
      sessionExpiredFired = true;
      try {
        if (sessionExpiredHandler) {
          await sessionExpiredHandler();
        } else {
          // Defensive fallback: nothing registered (e.g. an authenticated
          // request fired before Layout mounted). Never leave a zombie tab.
          clearStoredSession();
          sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1');
          window.location.assign('/login');
        }
      } catch (err) {
        // A failing teardown must still not leave the tab hammering.
        console.error('Session-expiry handling failed:', err);
        clearStoredSession();
        window.location.assign('/login');
      }
    }

    // Preserve the original error so callers' own catch blocks still run
    // (LoginPage relies on err.response.data.message for bad credentials).
    return Promise.reject(error);
  }
);

export default API;

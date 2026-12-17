import React, { createContext, useContext, useState, useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import LeftSidebar from "./RightSidebar";
import Header from "./Header";
import Toaster from "./Toaster";
import { usePushNotifications } from "../../hooks/usePushNotifications";
import socket, { connectSocket, disconnectSocket } from "../../utils/socket";
import { SidebarProvider, useSidebar } from "../ui/sidebar";
import { CallProvider } from "../Chat/Call/CallContext";
import liveTrackingService from "../../services/liveTrackingService";
import TrackingIndicator from "../tracking/TrackingIndicator";
import { getMyTrackingStatus } from "../../utils/locationApi";
import { getTodayAttendance } from "../../utils/attendanceApi";
import { getLocationConsent } from "../../utils/locationApi";
import LocationConsentModal from "./LocationConsentModal";
import {
  setSessionExpiredHandler,
  resetSessionExpiredGuard,
  SESSION_EXPIRED_FLAG,
} from "../../utils/api";

interface DashboardPreferences {
  projects: boolean;
  teams: boolean;
  todos: boolean;
  tickets: boolean;
  leaves: boolean;
  activities: boolean;
  performance: boolean;
}

interface LayoutContextType {
  dashboardPreferences: DashboardPreferences;
  updateDashboardPreferences: (preferences: DashboardPreferences) => void;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const useLayout = () => {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error('useLayout must be used within a LayoutProvider');
  }
  return context;
};

export default function Layout() {
  usePushNotifications();
  const navigate = useNavigate();
  const location = useLocation();

  const [dashboardPreferences, setDashboardPreferences] = useState<DashboardPreferences>({
    projects: true,
    teams: true,
    todos: true,
    tickets: true,
    leaves: true,
    activities: true,
    performance: true,
  });

  // Location consent state
  const [consentChecked, setConsentChecked] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);

  // Load preferences from localStorage on mount
  useEffect(() => {
    const savedPreferences = localStorage.getItem('dashboardPreferences');
    if (savedPreferences) {
      try {
        const parsed = JSON.parse(savedPreferences);
        const validatedPreferences: DashboardPreferences = {
          projects: typeof parsed.projects === 'boolean' ? parsed.projects : true,
          teams: typeof parsed.teams === 'boolean' ? parsed.teams : true,
          todos: typeof parsed.todos === 'boolean' ? parsed.todos : true,
          tickets: typeof parsed.tickets === 'boolean' ? parsed.tickets : true,
          leaves: typeof parsed.leaves === 'boolean' ? parsed.leaves : true,
          activities: typeof parsed.activities === 'boolean' ? parsed.activities : true,
          performance: typeof parsed.performance === 'boolean' ? parsed.performance : true,
        };
        setDashboardPreferences(validatedPreferences);
      } catch (error) {
        // If parsing fails, keep defaults
      }
    }
  }, []);

  // Check location consent on mount
  useEffect(() => {
    const checkConsent = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;
      
      try {
        const response = await getLocationConsent();
        const consent = response.data?.consent || { given: false };
        if (!consent.given) {
          setShowConsentModal(true);
        }
      } catch (error) {
        console.error('Failed to check location consent:', error);
      } finally {
        setConsentChecked(true);
      }
    };

    checkConsent();
  }, []);

  const handleConsentGiven = async () => {
    // Consent was given, start tracking
    setShowConsentModal(false);
    setConsentChecked(true);
  };

  // Open the authenticated socket connection once the layout (i.e. a logged-in
  // session) is mounted. Without this, real-time events never arrive after a
  // page refresh because the connection is no longer opened automatically.
  useEffect(() => {
    connectSocket();
  }, []);

  // ---------------------------------------------------------------------------
  // Live location tracking (app-scoped single watcher).
  //
  // Condition 1 — login tracking: starts as soon as a logged-in session mounts
  // and stops on logout (Header / session-expiry handler).
  // Condition 2 — attendance tracking: restored here after a page refresh while
  // the employee is still punched in; punch-in/out toggles it from the modal.
  //
  // The two run independently: punching out does not stop login tracking.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    // Wait for consent check to complete
    if (!consentChecked) return;

    let cancelled = false;

    const bootstrap = async () => {
      // 1. Re-sync with the server first: on a refresh the server may still
      //    hold sessions that this tab no longer knows about.
      let serverStatus: Awaited<ReturnType<typeof getMyTrackingStatus>> | null = null;
      try {
        serverStatus = await getMyTrackingStatus();
      } catch {
        serverStatus = null;
      }
      if (cancelled) return;

      if (serverStatus?.data) {
        await liveTrackingService.syncFromServer(serverStatus.data);
        if (cancelled) return;
      }

      // 2. Make sure login tracking is running (idempotent — the server
      //    returns the existing session when one is already open).
      // Only start if consent has been given
      const response = await getLocationConsent();
      const consent = response.data?.consent || { given: false };
      if (consent.given && !serverStatus?.data?.login?.active) {
        await liveTrackingService.start('login', 'app-open');
      }
      if (cancelled) return;

      // 3. Restore attendance tracking when the employee is still punched in.
      const alreadyAttendance = !!serverStatus?.data?.attendance?.active;
      if (!alreadyAttendance && consent.given) {
        try {
          const today = await getTodayAttendance();
          if (!cancelled && today?.status === 'punched-in') {
            await liveTrackingService.start('attendance', 'restore');
          }
        } catch {
          // Attendance lookup is best-effort: login tracking keeps running.
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      // Leaving Layout means the session ended (logout or token removal).
      // Attendance is stopped first so login tracking is the last condition
      // torn down — matching the server's punch-out semantics.
      void liveTrackingService.stopAll('logout');
    };
  }, [consentChecked]);

  // Report the current application section to the server so chat notifications
  // can be suppressed only while the recipient is actively viewing the exact
  // conversation. The Chat page reports its own (more specific) presence.
  //
  // The heartbeat deliberately does NOT include a section/conversation. That
  // lets the Chat page own the conversation id while this global timer only
  // keeps the session alive and reports tab visibility.
  useEffect(() => {
    const section = location.pathname.split('/')[1] || 'dashboard';
    const isChatSection = section === 'chat';

    const reportSection = () => {
      if (isChatSection) return;
      socket.emit('user:section:update', {
        section,
        conversationId: null,
        visible: document.visibilityState === 'visible',
      });
    };

    const sendHeartbeat = () => {
      if (!socket.connected) return;
      socket.emit('user:heartbeat', {
        visible: document.visibilityState === 'visible',
      });
    };

    reportSection();
    sendHeartbeat();
    socket.on('connect', reportSection);
    socket.on('connect', sendHeartbeat);
    document.addEventListener('visibilitychange', reportSection);
    document.addEventListener('visibilitychange', sendHeartbeat);

    const interval = window.setInterval(sendHeartbeat, 25 * 1000);

    return () => {
      socket.off('connect', reportSection);
      socket.off('connect', sendHeartbeat);
      document.removeEventListener('visibilitychange', reportSection);
      document.removeEventListener('visibilitychange', sendHeartbeat);
      window.clearInterval(interval);
    };
  }, [location.pathname]);

  // ---------------------------------------------------------------------------
  // Session expiry — teardown for the global 401 interceptor in utils/api.ts.
  //
  // ProtectedRoute only checks that a token EXISTS, so an expired token used
  // to leave a fully "logged in" UI retrying every endpoint forever (the
  // repeated "JWT verification error: jwt expired" lines in the server log).
  // The interceptor arms this handler exactly once per mount.
  //
  // ORDER MATTERS: stop tracking FIRST, while the Authorization header is
  // still attached, and only then clear the token. (If the token is already
  // dead the stop calls 401 as well — the service swallows that and still
  // stops the local GPS watcher; the orphaned server session is then closed
  // by the 30-minute idle sweeper.)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    resetSessionExpiredGuard();

    const handleSessionExpired = async () => {
      try {
        await liveTrackingService.stopAll('session-expired');
      } catch {
        // Best-effort: the local watcher stop inside stopAll always runs.
      }
      socket.emit('user:presence:offline');
      disconnectSocket();
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('role');
      localStorage.removeItem('userId');
      localStorage.removeItem('userName');
      // Survives the redirect so LoginPage can explain what happened.
      sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1');
      navigate('/login');
    };

    setSessionExpiredHandler(handleSessionExpired);
    return () => setSessionExpiredHandler(null);
  }, [navigate]);

  // Socket listener for logout
  useEffect(() => {
    const handleForcedLogout = () => {
      // Stop sharing location before the token disappears: the server call
      // still succeeds because this runs before localStorage is cleared.
      void liveTrackingService.stopAll('server-logout');
      socket.emit('user:presence:offline');
      disconnectSocket();
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('role');
      localStorage.removeItem('userId');
      localStorage.removeItem('userName');
      // Show message before redirect
      alert('Your session has expired or your account has been removed by the Super Admin. Please contact your administrator.');
      navigate('/login');
    };

    socket.on('logout', handleForcedLogout);

    return () => {
      socket.off('logout', handleForcedLogout);
    };
  }, [navigate]);

  const updateDashboardPreferences = (preferences: DashboardPreferences) => {
    setDashboardPreferences(preferences);
    localStorage.setItem('dashboardPreferences', JSON.stringify(preferences));
  };

  return (
    <LayoutContext.Provider value={{ dashboardPreferences, updateDashboardPreferences }}>
      {/* Global call state: rings on every page, one socket listener set. */}
      <CallProvider>
        <SidebarProvider
          style={
            {
              '--sidebar-width': '17rem',
              '--sidebar-width-mobile': '18rem',
              '--sidebar-width-icon': '4rem',
            } as React.CSSProperties
          }
        >
          <LeftSidebar />

          <AppContent>
            <Outlet />
          </AppContent>

          <Toaster />
        </SidebarProvider>
      </CallProvider>

      {/* Location Consent Modal */}
      <LocationConsentModal
        isOpen={showConsentModal}
        onClose={() => setShowConsentModal(false)}
        onConsentGiven={handleConsentGiven}
      />
    </LayoutContext.Provider>
  );
}

function AppContent({ children }: { children: React.ReactNode }) {
  const { toggleSidebar } = useSidebar();

  return (
    <div className="flex min-h-svh min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <Header onToggleSidebar={toggleSidebar} />
      <main className="w-full flex-1">{children}</main>
      {/* Floating live-tracking state badge (login / attendance / offline). */}
      <div className="pointer-events-none fixed bottom-3 left-3 z-40 md:bottom-4 md:left-4">
        <TrackingIndicator />
      </div>
    </div>
  );
}

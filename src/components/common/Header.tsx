import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Bell,
  Sun,
  LogOut,
  ChevronDown,
  Mail,
  Clock,
  X,
  CalendarDays,
  GraduationCap,
  History,
  Menu,
  MessageCircle,
} from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "../ui/avatar";
import socket, { disconnectSocket } from "../../utils/socket";
import liveTrackingService from "../../services/liveTrackingService";
import { formatDate } from "../../Common/Commonfunction";
import TextCKeditor from '../../components/common/TextCKeditor';
import API from '../../utils/api';
import toast from 'react-hot-toast';
import AttendanceVerificationModal from '../Punch/AttendanceVerificationModal';
import { getTodayAttendance } from '../../utils/attendanceApi';

interface HeaderProps {
  onToggleSidebar?: () => void;
}

const NOTIFICATION_PAGE_SIZE = 50;

const formatNotificationTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const notificationLink = (notification: any) => {
  if (notification?.data?.link) return notification.data.link;

  const type = String(notification?.type || '');
  if (type === 'chat_message') {
    const senderId = notification?.data?.senderId;
    return senderId ? `/chat?userId=${senderId}` : '/chat';
  }
  if (type.startsWith('holiday_')) return '/holidays';
  if (type.startsWith('event_')) return '/events';
  if (type.startsWith('todo_')) return '/todo';
  if (type.startsWith('ticket_')) return '/tickets';
  if (type.startsWith('team_')) return '/dashboard';
  if (type === 'employee_profile_updated') return '/profile';
  if (type.startsWith('leave_')) return '/reports';
  if (type.startsWith('quiz_')) return '/quiz';
  if (type.startsWith('course_')) return '/courses';
  if (type.startsWith('blog_')) return '/blogs';
  return null;
};

const notificationVisual = (type: string) => {
  if (type === 'chat_message') {
    return { Icon: MessageCircle, tone: 'bg-blue-100 text-blue-600' };
  }
  if (type.startsWith('holiday_') || type.startsWith('event_') || type.startsWith('course_') || type.startsWith('blog_')) {
    return { Icon: CalendarDays, tone: 'bg-amber-100 text-amber-600' };
  }
  if (type.startsWith('team_')) {
    return { Icon: Users, tone: 'bg-violet-100 text-violet-600' };
  }
  if (type === 'employee_profile_updated' || type.startsWith('leave_')) {
    return { Icon: Users, tone: 'bg-emerald-100 text-emerald-600' };
  }
  if (type.startsWith('todo_') || type.startsWith('ticket_')) {
    return { Icon: Clock, tone: 'bg-sky-100 text-sky-600' };
  }
  if (type.startsWith('quiz_')) {
    return { Icon: GraduationCap, tone: 'bg-indigo-100 text-indigo-600' };
  }
  return { Icon: Mail, tone: 'bg-blue-100 text-blue-600' };
};

export default function Header({ onToggleSidebar }: HeaderProps) {
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationTotal, setNotificationTotal] = useState(0);
  const [notificationPage, setNotificationPage] = useState(1);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [isPunchedIn, setIsPunchedIn] = useState(false);
  const [punchStatus, setPunchStatus] = useState<'not-punched-in' | 'punched-in' | 'punched-out'>('not-punched-in');
  const [punchInTime, setPunchInTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState("00:00:00");
  const [isOnBreak, setIsOnBreak] = useState(false);
  const [headerDark, setHeaderDark] = useState(
    () => localStorage.getItem("hrms-header-dark") === "true"
  );
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportFormData, setReportFormData] = useState({
    description: '',
    startTime: '',
    breakDuration: 0,
    endTime: '',
    workingHours: '',
    totalHours: '',
  });
  const [reportLoading, setReportLoading] = useState(false);
  const [punchModalMode, setPunchModalMode] = useState<'in' | 'out' | null>(null);
  const userId = localStorage.getItem("userId");
  const notificationsRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  // Chat toasts and notification events can arrive through more than one event
  // name (unified + legacy). These sets make both paths idempotent.
  const toastedChatMessagesRef = useRef<Set<string>>(new Set());
  const processedNotificationIdsRef = useRef<Set<string>>(new Set());

  // Keep the top bar in sync with the "Header dark" switch in Settings.
  useEffect(() => {
    const syncHeaderTheme = () =>
      setHeaderDark(localStorage.getItem("hrms-header-dark") === "true");
    window.addEventListener("hrms:header-dark", syncHeaderTheme);
    window.addEventListener("storage", syncHeaderTheme);
    return () => {
      window.removeEventListener("hrms:header-dark", syncHeaderTheme);
      window.removeEventListener("storage", syncHeaderTheme);
    };
  }, []);

  // Load notifications from API only (fully dynamic)
  useEffect(() => {
    if (userId) {
      fetchNotifications();
    }
  }, [userId]);

  const fetchNotifications = useCallback(async (page = 1, append = false) => {
    if (!userId) return;

    try {
      setNotificationsLoading(true);
      const response = await fetch(
        `${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/notifications/user/${userId}?page=${page}&limit=${NOTIFICATION_PAGE_SIZE}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        const apiNotifications = (data.notifications || []).map((n: any) => ({
          ...n,
          id: n._id,
          read: n.read,
          title: n.title,
          message: n.message,
          type: n.type,
          data: n.data,
          createdAt: n.createdAt
        }));

        setNotifications((previous) => {
          if (!append) return apiNotifications;
          const seen = new Set(previous.map((notification) => notification.id));
          return [...previous, ...apiNotifications.filter((notification: any) => !seen.has(notification.id))];
        });
        setUnreadCount(data.unreadCount || 0);
        setNotificationTotal(data.pagination?.total ?? apiNotifications.length);
        setNotificationPage(page);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setNotificationsLoading(false);
    }
  }, [userId]);

  // Non-intrusive chat toast. Clicking it opens the exact conversation.
  const showChatToast = useCallback(
    (notification: any) => {
      const key = String(
        notification?.data?.messageId ||
          notification?.data?.notificationId ||
          notification?._id ||
          '',
      );
      if (!key || toastedChatMessagesRef.current.has(key)) return;
      toastedChatMessagesRef.current.add(key);

      const senderName =
        notification?.data?.senderName ||
        notification?.actorName ||
        'A teammate';
      const preview =
        notification?.data?.preview ||
        String(notification?.message || 'New message').replace(/^[^:]+:\s*/, '');
      const link =
        notification?.data?.link ||
        (notification?.data?.senderId
          ? `/chat?userId=${notification.data.senderId}`
          : '/chat');

      toast.custom(
        (toastInstance) => (
          <button
            type="button"
            onClick={() => {
              toast.dismiss(toastInstance.id);
              setNotificationsOpen(false);
              navigate(link);
            }}
            className="flex w-[320px] max-w-[90vw] items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-lg transition hover:border-blue-200 hover:shadow-xl"
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
              <MessageCircle className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-slate-900">
                New message from {senderName}
              </span>
              <span className="mt-0.5 block line-clamp-2 text-xs text-slate-600">
                {preview}
              </span>
              <span className="mt-1 block text-[10px] font-medium text-blue-600">
                Open conversation
              </span>
            </span>
          </button>
        ),
        { duration: 6000, position: 'top-right' },
      );
    },
    [navigate],
  );

  const addIncomingNotification = useCallback(
    (notification: any, unreadCount?: number) => {
      if (!notification?._id) return;
      const id = String(notification._id);
      if (processedNotificationIdsRef.current.has(id)) return;
      processedNotificationIdsRef.current.add(id);

      const normalized = {
        ...notification,
        id,
        read: !!notification.read,
      };

      setNotifications((previous) => [
        normalized,
        ...previous.filter((item) => item.id !== id),
      ]);
      setNotificationTotal((previous) => previous + 1);

      if (typeof unreadCount === 'number') {
        setUnreadCount(unreadCount);
      } else if (!normalized.read) {
        setUnreadCount((previous) => previous + 1);
      }

      if (normalized.type === 'chat_message') {
        showChatToast(normalized);
      }
    },
    [showChatToast],
  );

  // Fetch today's attendance status (single source of truth for the header).
  const refreshPunchStatus = async () => {
    if (!userId) return;
    try {
      const data = await getTodayAttendance();
      const active = data.status === "punched-in";
      setPunchStatus(data.status);
      setIsPunchedIn(active);
      if (data.attendance?.punchInTime) {
        setPunchInTime(new Date(data.attendance.punchInTime));
      } else {
        setPunchInTime(null);
        setElapsedTime("00:00:00");
      }
    } catch (error) {
      console.error("Failed to fetch punch status:", error);
    }
  };

  useEffect(() => {
    const fetchBreakStatus = async () => {
      if (userId) {
        try {
          const response = await fetch(
            `${(import.meta as any).env.VITE_API_URL || "http://localhost:5000"
            }/breaks/status`,
            {
              headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
              },
            }
          );
          if (response.ok) {
            const data = await response.json();
            setIsOnBreak(data.isOnBreak);
          }
        } catch (error) {
          console.error("Failed to fetch break status:", error);
        }
      }
    };

    refreshPunchStatus();
    fetchBreakStatus();
  }, [userId]);

  // Keep the header pill in sync when attendance is recorded from any page.
  useEffect(() => {
    const refresh = () => refreshPunchStatus();
    socket.on("punch-in", refresh);
    socket.on("punch-out", refresh);
    return () => {
      socket.off("punch-in", refresh);
      socket.off("punch-out", refresh);
    };
  }, [userId]);

  // Update elapsed time every second when punched in
  useEffect(() => {
    let interval: number;
    if (isPunchedIn && punchInTime) {
      interval = setInterval(() => {
        const now = new Date();
        const diff = now.getTime() - punchInTime.getTime();
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setElapsedTime(
          `${hours.toString().padStart(2, "0")}:${minutes
            .toString()
            .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`
        );
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPunchedIn, punchInTime]);

  // Update report form data when modal opens
  useEffect(() => {
    if (showReportModal && punchInTime) {
      const now = new Date();
      const startTimeStr = punchInTime.toTimeString().slice(0, 5); // HH:MM format
      const endTimeStr = now.toTimeString().slice(0, 5); // HH:MM format

      // Fetch break duration
      const fetchBreakDuration = async () => {
        try {
          const response = await API.get('/breaks/duration');
          const breakDuration = response.data.totalBreakDuration || 0;

          // Calculate hours - handle overnight shifts
          const start = new Date(`1970-01-01T${startTimeStr}:00`);
          const end = new Date(`1970-01-01T${endTimeStr}:00`);
          let totalMinutes = (end.getTime() - start.getTime()) / (1000 * 60);

          // If negative, it means overnight (end time is next day)
          if (totalMinutes < 0) {
            totalMinutes = (24 * 60) + totalMinutes; // Add 24 hours
          }

          const totalHours = Math.floor(totalMinutes / 60);
          const totalMins = Math.floor(totalMinutes % 60);
          const totalHoursStr = `${totalHours.toString().padStart(2, '0')}:${totalMins.toString().padStart(2, '0')}`;

          const workingMinutes = Math.max(0, totalMinutes - breakDuration);
          const workingHours = Math.floor(workingMinutes / 60);
          const workingMins = Math.floor(workingMinutes % 60);
          const workingHoursStr = `${workingHours.toString().padStart(2, '0')}:${workingMins.toString().padStart(2, '0')}`;

          setReportFormData(prev => ({
            ...prev,
            startTime: startTimeStr,
            endTime: endTimeStr,
            breakDuration: breakDuration,
            totalHours: totalHoursStr,
            workingHours: workingHoursStr,
          }));
        } catch (error) {
          console.error('Error fetching break duration:', error);
          // Calculate without break duration - handle overnight shifts
          const start = new Date(`1970-01-01T${startTimeStr}:00`);
          const end = new Date(`1970-01-01T${endTimeStr}:00`);
          let totalMinutes = (end.getTime() - start.getTime()) / (1000 * 60);

          // If negative, it means overnight (end time is next day)
          if (totalMinutes < 0) {
            totalMinutes = (24 * 60) + totalMinutes; // Add 24 hours
          }

          const totalHours = Math.floor(totalMinutes / 60);
          const totalMins = Math.floor(totalMinutes % 60);
          const totalHoursStr = `${totalHours.toString().padStart(2, '0')}:${totalMins.toString().padStart(2, '0')}`;

          const workingMinutes = Math.max(0, totalMinutes);
          const workingHours = Math.floor(workingMinutes / 60);
          const workingMins = Math.floor(workingMinutes % 60);
          const workingHoursStr = `${workingHours.toString().padStart(2, '0')}:${workingMins.toString().padStart(2, '0')}`;

          setReportFormData(prev => ({
            ...prev,
            startTime: startTimeStr,
            endTime: endTimeStr,
            breakDuration: 0,
            totalHours: totalHoursStr,
            workingHours: workingHoursStr,
          }));
        }
      };

      fetchBreakDuration();
    }
  }, [showReportModal, punchInTime]);

  // Calculate hours when form data changes
  useEffect(() => {
    if (reportFormData.startTime && reportFormData.endTime) {
      const start = new Date(`1970-01-01T${reportFormData.startTime}:00`);
      const end = new Date(`1970-01-01T${reportFormData.endTime}:00`);
      let totalMinutes = (end.getTime() - start.getTime()) / (1000 * 60);

      // If negative, it means overnight (end time is next day)
      if (totalMinutes < 0) {
        totalMinutes = (24 * 60) + totalMinutes; // Add 24 hours
      }

      const totalHours = Math.floor(totalMinutes / 60);
      const totalMins = Math.floor(totalMinutes % 60);
      const totalHoursStr = `${totalHours.toString().padStart(2, '0')}:${totalMins.toString().padStart(2, '0')}`;

      const workingMinutes = Math.max(0, totalMinutes - reportFormData.breakDuration);
      const workingHours = Math.floor(workingMinutes / 60);
      const workingMins = Math.floor(workingMinutes % 60);
      const workingHoursStr = `${workingHours.toString().padStart(2, '0')}:${workingMins.toString().padStart(2, '0')}`;

      setReportFormData(prev => ({
        ...prev,
        totalHours: totalHoursStr,
        workingHours: workingHoursStr,
      }));
    }
  }, [reportFormData.startTime, reportFormData.endTime, reportFormData.breakDuration]);

  useEffect(() => {
    // Fetch user profile data from backend
    const fetchUserProfile = async () => {
      if (userId) {
        try {
          const response = await fetch(
            `${(import.meta as any).env.VITE_API_URL || "http://localhost:5000"
            }/users/${userId}`,
            {
              headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
              },
            }
          );
          if (response.ok) {
            const data = await response.json();
            setUserData(data);
          } else {
            console.error(
              "Failed to fetch user profile, status:",
              response.status,
              "userId:",
              userId
            );
            // Clear invalid user data from localStorage
            if (response.status === 404) {
              void liveTrackingService.stopAll('server-logout');
              localStorage.removeItem("token");
              localStorage.removeItem("role");
              localStorage.removeItem("userId");
              localStorage.removeItem("userName");
              // Redirect to login
              navigate("/login");
            }
          }
        } catch (error) {
          console.error("Failed to fetch user profile:", error);
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    };

    fetchUserProfile();

    // Re-sync after a reconnect so notifications received while offline are
    // not missed.
    const handleSocketReconnect = () => {
      fetchNotifications(1, false);
    };

    // Unified event emitted by the notification service for every module
    // (chat, holidays, teams, profile updates, ...).
    const handleNotificationNew = (payload: any) => {
      const notification = payload?.notification || payload;
      addIncomingNotification(notification, payload?.unreadCount);
    };

    // Legacy event name kept for older backend instances / other clients.
    const handleLegacyNotification = (notification: any) => {
      addIncomingNotification(notification);
    };

    // Ephemeral toast sent only to sessions that are NOT viewing the exact
    // conversation (used for the multi-tab case where a persistent record is
    // intentionally suppressed).
    const handleChatToast = (payload: any) => {
      showChatToast({
        _id: payload?.messageId,
        type: 'chat_message',
        message: `${payload?.senderName || 'A teammate'}: ${payload?.preview || ''}`,
        data: payload,
      });
    };

    const handleNotificationCount = (payload: any) => {
      if (typeof payload?.unreadCount === 'number') {
        setUnreadCount(payload.unreadCount);
      }
    };

    // Listen for break events to update break status
    const handleNewBreak = (newBreak: any) => {
      if (newBreak?.employee?._id === userId) {
        if (newBreak.action === 'Break In') {
          setIsOnBreak(true);
        } else if (newBreak.action === 'Break Out') {
          setIsOnBreak(false);
        }
      }
    };

    if (userId) {
      socket.on('connect', handleSocketReconnect);
      socket.on('notification:new', handleNotificationNew);
      socket.on(`notification-created-${userId}`, handleLegacyNotification);
      socket.on('chat:notification:toast', handleChatToast);
      socket.on('notification:count:update', handleNotificationCount);
      socket.on('newBreak', handleNewBreak);
    }

    return () => {
      socket.off('connect', handleSocketReconnect);
      socket.off('notification:new', handleNotificationNew);
      socket.off(`notification-created-${userId}`, handleLegacyNotification);
      socket.off('chat:notification:toast', handleChatToast);
      socket.off('notification:count:update', handleNotificationCount);
      socket.off('newBreak', handleNewBreak);
    };
  }, [userId, navigate, fetchNotifications, addIncomingNotification, showChatToast]);

  // Handle outside clicks to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Get user info from API response or fallback to localStorage
  const role = userData?.role || localStorage.getItem("role") || "Employee";
  const userName = userData
    ? `${userData.firstName} ${userData.lastName}`
    : localStorage.getItem("userName") || "User";
  const baseUrl = ((import.meta as any).env.VITE_API_URL || "http://localhost:5000").replace('', '');
  const userPhoto = userData?.photo || null;

  const handleLogout = () => {
    // Stop live location tracking BEFORE the token disappears: the server
    // call needs the Authorization header to close the sessions.
    void liveTrackingService.stopAll('logout').finally(() => {
      // Close the authenticated socket before clearing the token.
      disconnectSocket();
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("role");
      localStorage.removeItem("userId");
      localStorage.removeItem("userName");
      navigate("/login");
    });
  };

  const handlePunch = async () => {
    if (punchStatus === "punched-out") {
      toast.error("Your attendance for today is already completed.");
      return;
    }
    if (isPunchedIn && isOnBreak) {
      toast.error("Need to Break Out first.");
      return;
    }
    setPunchModalMode(isPunchedIn ? "out" : "in");
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDescription = reportFormData.description.replace(/<[^>]*>/g, '').trim();
    if (!cleanDescription) {
      toast.error('Please fill in the report description');
      return;
    }

    setReportLoading(true);
    try {
      // Attendance was already recorded via the verification modal, so this
      // only stores the daily report.
      await API.post('/reports', {
        description: reportFormData.description,
        startTime: reportFormData.startTime,
        breakDuration: reportFormData.breakDuration,
        endTime: reportFormData.endTime,
        workingHours: reportFormData.workingHours,
        totalHours: reportFormData.totalHours,
      });

      setShowReportModal(false);
      setReportFormData({
        description: '',
        startTime: '',
        breakDuration: 0,
        endTime: '',
        workingHours: '',
        totalHours: '',
      });
      toast.success('Daily report submitted successfully!');
    } catch (error: any) {
      console.error("Failed to submit report:", error);
      if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error("An error occurred while submitting report");
      }
    } finally {
      setReportLoading(false);
    }
  };

  const toggleDropdown = () => {
    setDropdownOpen(!dropdownOpen);
    setNotificationsOpen(false);
  };

  const toggleNotifications = () => {
    setNotificationsOpen(!notificationsOpen);
    setDropdownOpen(false);
  };

  const markNotificationAsRead = async (notificationId: string) => {
    // Optimistic update so the badge and row change instantly.
    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === notificationId ? { ...notification, read: true } : notification
      )
    );
    setUnreadCount((previous) => Math.max(0, previous - 1));

    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        console.error('Failed to mark notification as read');
        fetchNotifications(1, false);
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
      fetchNotifications(1, false);
    }
  };

  const markAllNotificationsAsRead = async () => {
    if (!userId) return;

    setNotifications((previous) => previous.map((notification) => ({ ...notification, read: true })));
    setUnreadCount(0);

    try {
      const response = await fetch(`${(import.meta as any).env.VITE_API_URL || 'http://localhost:5000'}/notifications/user/${userId}/read-all`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        console.error('Failed to mark all notifications as read');
        fetchNotifications(1, false);
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      fetchNotifications(1, false);
    }
  };

  const handleNotificationClick = async (notification: any) => {
    if (!notification.read && notification.id) {
      await markNotificationAsRead(notification.id);
    }

    const link = notificationLink(notification);
    if (link) {
      setNotificationsOpen(false);
      navigate(link);
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${headerDark
        ? "border-slate-800 bg-slate-900/95"
        : "border-border/70 bg-white/90"
        }`}
    >
      <div className="px-3 py-2.5 sm:px-6 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 items-center space-x-2 sm:space-x-4">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle sidebar"
              aria-controls="app-sidebar"
              className={`shrink-0 rounded-lg p-2 transition-colors ${headerDark
                ? "text-slate-300 hover:bg-slate-800 hover:text-white"
                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          <div className="flex min-w-0 items-center space-x-1 sm:space-x-4">
            {/* Punch Button - Employees and HR */}
            {(role === "Employee" || role === "HR") && (
              <button
                onClick={handlePunch}
                disabled={punchStatus === "punched-out"}
                className={`flex items-center sm:space-x-1 space-x-2 sm:px-2 px-4 sm:py-1 py-2 rounded-lg font-medium transition-colors ${
                  punchStatus === "punched-out"
                    ? "bg-gray-100 text-gray-500 cursor-default"
                    : isPunchedIn
                      ? "bg-red-500 hover:bg-red-600 text-white"
                      : "bg-green-500 hover:bg-green-600 text-white"
                }`}
              >
                <Clock className="sm:h-4 sm:w-4 h-5 w-5" />
                <span className="sm:text-sm">
                  {punchStatus === "punched-out"
                    ? "Punched Out"
                    : isPunchedIn
                      ? `Punch Out (${elapsedTime})`
                      : "Punch In"}
                </span>
              </button>
            )}

            {/* Search */}
            {/* <div className="relative">
              <Search className="h-5 w-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search..."
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-64"
              />
            </div> */}

            {/* Notifications */}
            <div className="relative inline-block text-left" ref={notificationsRef}>
              {/* Notification Button */}
              <button
                onClick={toggleNotifications}
                className={`relative p-2 rounded-lg transition-colors ${headerDark
                  ? "text-slate-300 hover:text-white hover:bg-slate-800"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                  }`}
              >
                <Bell className="h-6 w-6" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-medium rounded-full h-5 w-5 flex items-center justify-center shadow">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Dropdown Menu */}
              {notificationsOpen && (
                <div
                  className="absolute right-0 z-50 mt-3 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground shadow-large animate-in fade-in slide-in-from-top-1 duration-150 sm:w-80"
                >
                  {/* Header */}
                  <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
                        Notifications
                      </h3>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    <button
                      onClick={markAllNotificationsAsRead}
                      disabled={unreadCount === 0}
                      className="text-xs font-medium text-blue-600 hover:underline disabled:cursor-default disabled:text-gray-400 disabled:no-underline"
                    >
                      Mark all read
                    </button>
                  </div>

                  {/* Notification List */}
                  <div className="max-h-96 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-gray-500 text-sm">
                        No notifications yet
                      </div>
                    ) : (
                      notifications.map((notification) => {
                        const visual = notificationVisual(String(notification.type || ''));
                        const NotificationIcon = visual.Icon;
                        return (
                          <button
                            type="button"
                            key={notification.id}
                            className={`w-full border-b border-gray-100 p-4 text-left transition hover:bg-gray-50 ${notification.read ? 'bg-white' : 'bg-blue-50/40'
                              }`}
                            onClick={() => handleNotificationClick(notification)}
                          >
                            <div className="flex items-start space-x-3">
                              <div className={`shrink-0 rounded-full p-2 ${visual.tone}`}>
                                <NotificationIcon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className={`text-sm ${notification.read ? 'font-medium text-gray-700' : 'font-semibold text-gray-900'}`}>
                                    {notification.title || 'Notification'}
                                  </p>
                                  {!notification.read && (
                                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                                  )}
                                </div>
                                <p className={`mt-1 text-xs leading-relaxed ${notification.read ? 'text-gray-500' : 'text-gray-700'}`}>
                                  {notification.message}
                                </p>
                                <p className="mt-2 text-[11px] text-gray-400">
                                  {formatNotificationTime(notification.createdAt)}
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}

                    {notifications.length > 0 && notifications.length < notificationTotal && (
                      <div className="border-t border-gray-100 p-3">
                        <button
                          type="button"
                          onClick={() => fetchNotifications(notificationPage + 1, true)}
                          disabled={notificationsLoading}
                          className="w-full text-xs font-medium text-blue-600 hover:underline disabled:opacity-50"
                        >
                          {notificationsLoading ? 'Loading…' : 'Load older notifications'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>


            {/* Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={toggleDropdown}
                className={`flex items-center space-x-3 p-2 rounded-lg transition-colors ${headerDark
                  ? "hover:bg-slate-800"
                  : "hover:bg-gray-100"
                  }`}
              >
                <Avatar className="w-8 h-8">
                  <AvatarImage src={userPhoto} alt="Profile" onError={(e) => { e.currentTarget.src = "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRaAsJaTD22xdCgfrjTCJzLQmODiZ-tYaXisA&s"; }} />
                  <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-600 text-white text-sm font-medium">
                    {userName.split(" ").map((n) => n[0]).join("").toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {/* <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">
                    {userName}
                  </p>
                  <p className="text-xs text-gray-500">{role}</p>
                </div> */}
                <ChevronDown className={`h-4 w-4 ${headerDark ? "text-slate-400" : "text-gray-500"}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground shadow-large animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center space-x-3">
                      <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">
                    {userName}
                  </p>
                  <p className="text-xs text-gray-500">{role}</p>
                </div>
                      <p></p>
                    </div>
                  </div>
                  <div className="p-2">
                    <button
                      onClick={() => navigate('/profile')}
                      className="flex items-center space-x-3 w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <Users className="h-4 w-4" />
                      <span>Profile</span>
                    </button>
                     {(role === "Admin" || role === "SuperAdmin") && (
                    <button
                      onClick={() => navigate(`/employees/view/${userId}?tab=calendar`)}
                      className="flex items-center space-x-3 w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <CalendarDays className="h-4 w-4" />
                      <span>Calendar</span>
                    </button>
                    )}
                     {(role === "Admin" || role === "SuperAdmin") && (
                    <button
                      onClick={() => navigate(`/employees/view/${userId}?tab=timeline`)}
                      className="flex items-center space-x-3 w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <History className="h-4 w-4" />
                      <span>Timeline</span>
                    </button>
                    )}
                    {role !== "Employee" && (
                    <button
                      onClick={() => navigate('/saturday-setting')}
                      className="flex items-center space-x-3 w-full px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <Sun className="h-4 w-4" />
                      <span>Saturday Setting</span>
                    </button>
                    )}
                    <button
                      onClick={handleLogout}
                      className="flex items-center space-x-3 w-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Daily Report Modal for Punch Out */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border/70 bg-card p-6 shadow-large animate-in zoom-in-95 duration-150">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">Add Daily Report</h2>
              <button
                onClick={() => setShowReportModal(false)}
                className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReportSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Report Description *
                </label>
                <div className="border border-gray-300 rounded-lg">
                  <TextCKeditor
                    data={reportFormData.description}
                    onChange={(data) => setReportFormData(prev => ({ ...prev, description: data }))}
                    config={{
                      toolbar: [
                        'bold', 'italic', 'underline', 'strikethrough', '|',
                        'numberedList', 'bulletedList', '|',
                        'link', 'blockQuote', '|',
                        'undo', 'redo'
                      ],
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={reportFormData.startTime}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                    readOnly
                  />
                  <p className="text-xs text-gray-500 mt-1">Your punch-in time</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Break Duration (minutes)
                  </label>
                  <input
                    type="number"
                    value={reportFormData.breakDuration}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                    readOnly
                  />
                  <p className="text-xs text-gray-500 mt-1">Auto-calculated from today's breaks</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={reportFormData.endTime}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                    readOnly
                  />
                  <p className="text-xs text-gray-500 mt-1">Current time</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Today's Working Hours
                  </label>
                  <input
                    type="text"
                    value={reportFormData.workingHours}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                    readOnly
                  />
                  <p className="text-xs text-gray-500 mt-1">End Time - Start Time - Break Duration</p>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Today's Total Hours
                  </label>
                  <input
                    type="text"
                    value={reportFormData.totalHours}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                    readOnly
                  />
                  <p className="text-xs text-gray-500 mt-1">End Time - Start Time</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-border/60 pt-4">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="rounded-lg border border-border bg-card px-5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportLoading || !reportFormData.description.trim()}
                  className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {reportLoading ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AttendanceVerificationModal
        isOpen={punchModalMode !== null}
        mode={punchModalMode || "in"}
        onClose={() => setPunchModalMode(null)}
        onSuccess={() => {
          const wasPunchOut = punchModalMode === "out";
          setPunchModalMode(null);
          refreshPunchStatus();
          if (wasPunchOut) setShowReportModal(true);
        }}
      />
    </header>
  );
}
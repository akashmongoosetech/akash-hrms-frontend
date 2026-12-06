import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import EmployeeMap from '../../components/tracking/EmployeeMap';
import GeoFenceManager from '../../components/tracking/GeoFenceManager';
import {
  getLiveLocations,
  getEmployeesForTracking,
  getTrackingStats,
  getUnreadAlertCount,
  EmployeeLocation,
  TrackingStats
} from '../../utils/locationApi';
import { connectSocket, disconnectSocket } from '../../utils/socket';
import socket from '../../utils/socket';
import {
  MapPin,
  Users,
  AlertTriangle,
  Settings,
  Search,
  RefreshCw,
  Filter,
  CheckCircle2,
  Activity,
  Clock
} from 'lucide-react';

interface DropdownEmployee {
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  employeePhoto?: string;
  employeeCode?: string | null;
  isOnline: boolean;
  isStale?: boolean;
  trackingStatus?: string | null;
  trackingSource?: 'login' | 'attendance' | null;
  tracking?: { login: boolean; attendance: boolean };
  attendance?: { status: string; punchInTime?: string } | null;
  permission?: string;
  accuracy?: number;
  timestamp?: string;
  department?: string;
  role?: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Admin live tracking dashboard.
 *
 * This component is the SINGLE owner of live location state: it fetches
 * `/location/live` + `/location/employees` + `/location/stats` and applies
 * every socket event itself. `EmployeeMap` and the sidebar are pure
 * presentations of that state, so a marker and its list row can never
 * disagree, and there is exactly one `tracking:location:update` listener.
 */
const AdminTracking: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'map' | 'geofences'>('map');
  const [liveLocations, setLiveLocations] = useState<EmployeeLocation[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [employees, setEmployees] = useState<DropdownEmployee[]>([]);
  const [stats, setStats] = useState<TrackingStats | null>(null);
  const [dropdownLoading, setDropdownLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const socketListenerRef = useRef<boolean>(false);

  const formatTime = (timestamp?: string | null) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    return date.toLocaleDateString();
  };

  const fetchLiveLocations = useCallback(async () => {
    try {
      const response = await getLiveLocations();
      if (response.success) {
        setLiveLocations(response.data);
      }
    } catch (err) {
      console.error('Error fetching live locations:', err);
    }
  }, []);

  const fetchEmployees = useCallback(async () => {
    setDropdownLoading(true);
    setError(null);
    try {
      const response = await getEmployeesForTracking();
      if (response.success && response.data) {
        const dropdownEmployees = response.data.map((emp: any) => ({
          employeeId: emp.employeeId,
          employeeName: emp.employeeName || emp.firstName || 'Unknown',
          employeeEmail: emp.employeeEmail || emp.email || '',
          employeePhoto: emp.employeePhoto || emp.photo,
          employeeCode: emp.employeeCode || null,
          isOnline: emp.isOnline !== undefined ? emp.isOnline : false,
          isStale: emp.isStale || false,
          trackingStatus: emp.trackingStatus || null,
          trackingSource: emp.trackingSource || null,
          tracking: emp.tracking || { login: false, attendance: false },
          attendance: emp.attendance || null,
          permission: emp.permission || 'unknown',
          accuracy: emp.accuracy,
          timestamp: emp.timestamp,
          department: emp.department || '',
          role: emp.role,
          latitude: emp.latitude,
          longitude: emp.longitude
        }));
        setEmployees(dropdownEmployees);
      } else {
        setEmployees([]);
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
      setEmployees([]);
      setError('Failed to load employees');
    } finally {
      setDropdownLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const response = await getTrackingStats();
      if (response.success) setStats(response.data);
    } catch (err) {
      // Stats are a nicety: the live list still renders without them.
      console.error('Error fetching tracking stats:', err);
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    try {
      const response = await getUnreadAlertCount();
      // Backend returns { success, data: { count } }.
      const count =
        typeof response?.data?.count === 'number'
          ? response.data.count
          : typeof response?.count === 'number'
            ? response.count
            : typeof response?.data === 'number'
              ? response.data
              : null;
      if (count !== null) setUnreadAlerts(count);
    } catch {
      // Geofence alerts are optional.
    }
  }, []);

  useEffect(() => {
    connectSocket();
    if (socket.connected) {
      socket.emit('tracking:join');
    } else {
      socket.once('connect', () => {
        socket.emit('tracking:join');
      });
    }

    fetchLiveLocations();
    fetchEmployees();
    fetchStats();
    fetchAlerts();

    const refreshInterval = window.setInterval(() => {
      fetchStats();
      fetchAlerts();
    }, 30000);

    return () => {
      socket.off('tracking:location:update');
      socket.off('tracking:employee:online');
      socket.off('tracking:employee:offline');
      socket.off('tracking:start');
      socket.off('tracking:stop');
      socket.off('connect');
      window.clearInterval(refreshInterval);
      disconnectSocket();
    };
  }, [fetchLiveLocations, fetchEmployees, fetchStats, fetchAlerts]);

  // Merge a fix into a live-location row (shared by socket + fetch paths).
  const mergeLiveLocation = useCallback((data: any): EmployeeLocation => {
    const base: EmployeeLocation = {
      _id: data.employeeId,
      employeeId: data.employeeId,
      employeeName: data.employee?.firstName
        ? `${data.employee.firstName} ${data.employee.lastName || ''}`.trim()
        : 'Unknown Employee',
      employeeEmail: data.employee?.email || '',
      employeePhoto: data.employee?.photo,
      employeeCode: data.employee?.employeeCode || null,
      department: data.employee?.department || undefined,
      role: data.employee?.role || undefined,
      latitude: data.location.latitude,
      longitude: data.location.longitude,
      accuracy: data.location.accuracy,
      timestamp: data.location.timestamp,
      isOnline: true,
      isStale: false,
      trackingStatus: data.location.trackingStatus || 'Active',
      trackingSource: data.location.trackingSource,
      tracking: data.tracking || { login: false, attendance: false },
      attendance: data.attendance || null
    };
    return base;
  }, []);

  useEffect(() => {
    if (socketListenerRef.current) return;

    const handleLocationUpdate = (data: any) => {
      if (!data?.employeeId || !data?.location) return;

      const merged = mergeLiveLocation(data);

      setLiveLocations((prev) => {
        const existingIndex = prev.findIndex((e) => e.employeeId === data.employeeId);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = { ...updated[existingIndex], ...merged };
          return updated;
        }
        return [...prev, merged];
      });

      setEmployees((prev) => {
        const existingIndex = prev.findIndex((e) => e.employeeId === data.employeeId);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            isOnline: true,
            isStale: false,
            accuracy: data.location.accuracy,
            timestamp: data.location.timestamp,
            trackingStatus: data.location.trackingStatus || 'Active',
            trackingSource: data.location.trackingSource || updated[existingIndex].trackingSource,
            tracking: data.tracking || updated[existingIndex].tracking,
            attendance: data.attendance ?? updated[existingIndex].attendance
          };
          return updated;
        }
        return prev;
      });

      if (data.alerts && data.alerts.length > 0) {
        setUnreadAlerts((count) => count + data.alerts.length);
      }
    };

    /**
     * Transition events. They are handled by flipping the in-memory flags —
     * NO refetch, so the map never blinks and offline employees keep their
     * last known marker (just greyed out).
     */
    const applyPresence = (employeeId: string, online: boolean) => {
      setLiveLocations((prev) =>
        prev.map((e) =>
          e.employeeId === employeeId
            ? { ...e, isOnline: online, isStale: online ? false : e.isStale }
            : e
        )
      );
      setEmployees((prev) =>
        prev.map((e) =>
          e.employeeId === employeeId
            ? { ...e, isOnline: online, isStale: online ? false : e.isStale }
            : e
        )
      );
    };

    const handleEmployeeOnline = (data: any) => {
      if (data?.employeeId) applyPresence(String(data.employeeId), true);
    };

    const handleEmployeeOffline = (data: any) => {
      if (data?.employeeId) applyPresence(String(data.employeeId), false);
    };

    const handleTrackingStart = (data: any) => {
      if (!data?.employeeId) return;
      const id = String(data.employeeId);
      setLiveLocations((prev) =>
        prev.map((e) =>
          e.employeeId === id
            ? {
                ...e,
                tracking: { ...(e.tracking || { login: false, attendance: false }), attendance: true },
                trackingStatus: 'Active'
              }
            : e
        )
      );
      setEmployees((prev) =>
        prev.map((e) =>
          e.employeeId === id
            ? { ...e, tracking: { ...(e.tracking || { login: false, attendance: false }), attendance: true } }
            : e
        )
      );
    };

    const handleTrackingStop = (data: any) => {
      if (!data?.employeeId) return;
      const id = String(data.employeeId);
      const loginContinues = !!data.loginTrackingContinues;
      setLiveLocations((prev) =>
        prev.map((e) =>
          e.employeeId === id
            ? {
                ...e,
                tracking: {
                  ...(e.tracking || { login: false, attendance: false }),
                  attendance: false,
                  // After punch-out login tracking may still be running; if the
                  // server says so, the employee stays online.
                  login: loginContinues || !!e.tracking?.login
                },
                isOnline: loginContinues || e.isOnline
              }
            : e
        )
      );
      setEmployees((prev) =>
        prev.map((e) =>
          e.employeeId === id
            ? {
                ...e,
                tracking: {
                  ...(e.tracking || { login: false, attendance: false }),
                  attendance: false,
                  login: loginContinues || !!e.tracking?.login
                },
                isOnline: loginContinues || e.isOnline
              }
            : e
        )
      );
      fetchStats();
    };

    socket.on('tracking:location:update', handleLocationUpdate);
    socket.on('tracking:employee:online', handleEmployeeOnline);
    socket.on('tracking:employee:offline', handleEmployeeOffline);
    socket.on('tracking:start', handleTrackingStart);
    socket.on('tracking:stop', handleTrackingStop);
    socketListenerRef.current = true;

    return () => {
      socket.off('tracking:location:update', handleLocationUpdate);
      socket.off('tracking:employee:online', handleEmployeeOnline);
      socket.off('tracking:employee:offline', handleEmployeeOffline);
      socket.off('tracking:start', handleTrackingStart);
      socket.off('tracking:stop', handleTrackingStop);
      socketListenerRef.current = false;
    };
  }, [mergeLiveLocation, fetchStats]);

  const handleEmployeeSelect = (employeeId: string) => {
    setSelectedEmployee(employeeId);
  };

  const departments = useMemo(
    () => Array.from(new Set(employees.map((emp) => emp.department).filter(Boolean))).sort(),
    [employees]
  );

  const filteredEmployees = employees.filter((emp) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      emp.employeeName.toLowerCase().includes(term) ||
      emp.employeeEmail.toLowerCase().includes(term) ||
      (emp.employeeCode || '').toLowerCase().includes(term) ||
      emp.employeeId.toLowerCase().includes(term);

    const matchesDepartment = !departmentFilter || emp.department === departmentFilter;

    let matchesStatus = true;
    if (statusFilter === 'online') {
      matchesStatus = emp.isOnline && !emp.isStale;
    } else if (statusFilter === 'offline') {
      matchesStatus = !emp.isOnline && !emp.isStale;
    } else if (statusFilter === 'stale') {
      matchesStatus = !!emp.isStale;
    }

    let matchesSource = true;
    if (sourceFilter === 'login') matchesSource = !!emp.tracking?.login;
    else if (sourceFilter === 'attendance') matchesSource = !!emp.tracking?.attendance;
    else if (sourceFilter === 'punched-in') matchesSource = emp.attendance?.status === 'punched-in';

    return matchesSearch && matchesDepartment && matchesStatus && matchesSource;
  });

  const onlineCount = liveLocations.filter((e) => e.isOnline && !e.isStale).length;
  const offlineCount = liveLocations.filter((e) => !e.isOnline).length;
  const staleCount = liveLocations.filter((e) => e.isStale).length;
  const totalCount = liveLocations.length;
  const loginTrackedCount = liveLocations.filter((e) => e.tracking?.login).length;
  const attendanceTrackedCount = liveLocations.filter((e) => e.tracking?.attendance).length;

  const selectedEmployeeData =
    employees.find((e) => e.employeeId === selectedEmployee) ||
    liveLocations.find((e) => e.employeeId === selectedEmployee);

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      {/* ===================== Header ===================== */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-3 sm:px-6 py-2.5 sm:py-4 flex-shrink-0">
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {/* Row 1: Title + Live counts + Right actions */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold text-gray-800 whitespace-nowrap">
                Employee Tracking
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-sm">
                <span className="flex items-center gap-1 text-green-600">
                  <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  {stats ? stats.online : onlineCount} Online
                </span>
                <span className="flex items-center gap-1 text-amber-600">
                  <span className="w-2 h-2 bg-amber-500 rounded-full" />
                  {staleCount} Stale
                </span>
                <span className="flex items-center gap-1 text-gray-500">
                  <span className="w-2 h-2 bg-gray-400 rounded-full" />
                  {stats ? stats.offline : offlineCount} Offline
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
              {/* Server-computed stats (real, never hardcoded) */}
              <div
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-50 rounded-lg text-xs text-blue-700"
                title="Login tracking / attendance tracking"
              >
                <Activity size={14} />
                <span className="font-semibold">
                  {stats ? stats.trackedLogin : loginTrackedCount}
                </span>
                <span className="opacity-70">login</span>
                <span className="opacity-40">/</span>
                <span className="font-semibold">
                  {stats ? stats.trackedAttendance : attendanceTrackedCount}
                </span>
                <span className="opacity-70">attendance</span>
              </div>

              <div
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-100 rounded-lg text-xs sm:text-sm"
                title="Total employees with a stored location"
              >
                <span className="text-gray-500">Total:</span>
                <span className="font-semibold text-gray-900">
                  {stats ? stats.totalEmployees : totalCount}
                </span>
              </div>

              {/* Alerts Badge */}
              {unreadAlerts > 0 && (
                <button
                  onClick={() => setActiveTab('geofences')}
                  className="relative p-1.5 sm:p-2 text-red-500 hover:bg-red-50 rounded-lg"
                >
                  <AlertTriangle size={20} className="sm:hidden" />
                  <AlertTriangle size={24} className="hidden sm:block" />
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] sm:text-xs rounded-full w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center">
                    {unreadAlerts}
                  </span>
                </button>
              )}

              {/* Refresh */}
              <button
                onClick={() => {
                  fetchLiveLocations();
                  fetchEmployees();
                  fetchStats();
                  fetchAlerts();
                }}
                className="p-1.5 sm:p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                title="Refresh"
              >
                <RefreshCw size={20} className="sm:hidden" />
                <RefreshCw size={24} className="hidden sm:block" />
              </button>
            </div>
          </div>

          {/* Row 2: Tabs + Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
            {/* Tab Switcher */}
            <div className="flex bg-gray-100 rounded-lg p-1 w-full sm:w-auto flex-shrink-0">
              <button
                onClick={() => setActiveTab('map')}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-md transition text-xs sm:text-sm font-medium ${
                  activeTab === 'map' ? 'bg-white shadow text-blue-600' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <MapPin size={16} className="sm:hidden" />
                <MapPin size={18} className="hidden sm:block" />
                Live Map
              </button>
              <button
                onClick={() => setActiveTab('geofences')}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-md transition text-xs sm:text-sm font-medium ${
                  activeTab === 'geofences' ? 'bg-white shadow text-blue-600' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Settings size={16} className="sm:hidden" />
                <Settings size={18} className="hidden sm:block" />
                Geo-Fences
              </button>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
              {/* Status Filter */}
              <div className="relative">
                <Filter
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                  size={15}
                />
                <select
                  onChange={(e) => setStatusFilter(e.target.value)}
                  value={statusFilter}
                  className="w-full sm:w-auto pl-8 pr-6 py-1.5 sm:py-2 border border-gray-300 rounded-lg text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Status</option>
                  <option value="online">Online</option>
                  <option value="stale">Stale</option>
                  <option value="offline">Offline</option>
                </select>
              </div>

              {/* Tracking-source Filter (login / attendance independence) */}
              <div className="relative">
                <Clock
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                  size={15}
                />
                <select
                  onChange={(e) => setSourceFilter(e.target.value)}
                  value={sourceFilter}
                  className="w-full sm:w-auto pl-8 pr-6 py-1.5 sm:py-2 border border-gray-300 rounded-lg text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Tracking</option>
                  <option value="login">Login tracked</option>
                  <option value="attendance">Attendance tracked</option>
                  <option value="punched-in">Punched in</option>
                </select>
              </div>

              {/* Department Filter */}
              {departments.length > 0 && (
                <div className="relative">
                  <Search
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    size={15}
                  />
                  <select
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    value={departmentFilter}
                    className="w-full sm:w-auto pl-8 pr-6 py-1.5 sm:py-2 border border-gray-300 rounded-lg text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">All Departments</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Employee Dropdown */}
              <div className="relative col-span-2 sm:col-span-1 sm:min-w-[200px]">
                <Search
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                  size={15}
                />
                <select
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value) {
                      handleEmployeeSelect(value);
                    }
                  }}
                  value={selectedEmployee || ''}
                  className="w-full sm:w-auto pl-8 pr-6 py-1.5 sm:py-2 border border-gray-300 rounded-lg text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={dropdownLoading}
                >
                  <option value="">Select Employee</option>
                  {dropdownLoading ? (
                    <option value="" disabled>Loading employees...</option>
                  ) : (
                    employees.map((emp) => (
                      <option key={emp.employeeId} value={emp.employeeId}>
                        {emp.employeeName} ({emp.employeeEmail}){emp.isOnline ? ' ● Online' : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ===================== Content ===================== */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden min-h-0">
        {activeTab === 'map' ? (
          <>
            {/* ---------- Map (top on mobile, right on desktop) ---------- */}
            <div className="order-1 lg:order-2 relative w-full h-[40vh] min-h-[240px] flex-shrink-0 lg:h-full lg:min-h-0 lg:flex-1">
              <EmployeeMap
                employees={liveLocations}
                selectedEmployeeId={selectedEmployee || undefined}
                onEmployeeSelect={handleEmployeeSelect}
                showRoutes={true}
                showGeoFences={true}
              />
            </div>

            {/* ---------- Sidebar (bottom on mobile, left on desktop) ---------- */}
            <div className="order-2 lg:order-1 w-full lg:w-80 flex-shrink-0 flex flex-col bg-white border-t lg:border-t-0 lg:border-r border-gray-200 lg:h-full lg:min-h-0">
              {/* Selected Employee Info Card */}
              {selectedEmployee && selectedEmployeeData && (
                <div className="p-2.5 sm:p-3 border-b border-gray-200 bg-gray-50 flex-shrink-0">
                  <div className="bg-white rounded-lg shadow-sm border-l-4 border-blue-500 p-2.5 sm:p-3">
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {selectedEmployeeData.employeePhoto ? (
                          <img
                            src={selectedEmployeeData.employeePhoto}
                            alt={selectedEmployeeData.employeeName}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center text-gray-500 font-medium text-sm">
                            {selectedEmployeeData.employeeName.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-semibold text-gray-900 text-sm truncate">
                              {selectedEmployeeData.employeeName}
                            </h3>
                            <p className="text-[11px] sm:text-xs text-gray-500 truncate">
                              {selectedEmployeeData.employeeCode
                                ? `ID: ${selectedEmployeeData.employeeCode}`
                                : `ID: ${selectedEmployeeData.employeeId}`}
                              <span className="hidden sm:inline">
                                {' '}| {selectedEmployeeData.department || 'No department'}
                              </span>
                            </p>
                            {selectedEmployeeData.role && (
                              <p className="hidden sm:block text-[11px] text-gray-400">
                                {selectedEmployeeData.role}
                              </p>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium flex-shrink-0 ${
                              selectedEmployeeData.isOnline
                                ? 'bg-green-100 text-green-700'
                                : selectedEmployeeData.isStale
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {selectedEmployeeData.isOnline
                              ? 'Online'
                              : selectedEmployeeData.isStale
                              ? 'Stale'
                              : 'Offline'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Independent tracking conditions */}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          selectedEmployeeData.tracking?.login
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        Login {selectedEmployeeData.tracking?.login ? 'on' : 'off'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          selectedEmployeeData.tracking?.attendance
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        Attendance {selectedEmployeeData.tracking?.attendance ? 'on' : 'off'}
                      </span>
                      {selectedEmployeeData.permission &&
                        selectedEmployeeData.permission !== 'granted' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-100 text-red-700">
                            Permission: {selectedEmployeeData.permission}
                          </span>
                        )}
                    </div>

                    <div className="mt-2 space-y-0.5 text-[11px] sm:text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-500">Status</span>
                        <span className="text-gray-900 truncate">
                          {selectedEmployeeData.trackingStatus || 'Unknown'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-500">Accuracy</span>
                        <span className="text-gray-900">
                          ±{Math.round(selectedEmployeeData.accuracy || 0)}m
                        </span>
                      </div>
                      <div className="hidden sm:flex justify-between gap-2">
                        <span className="text-gray-500">Latitude</span>
                        <span className="font-mono text-gray-900">
                          {selectedEmployeeData.latitude?.toFixed(6) || 'N/A'}
                        </span>
                      </div>
                      <div className="hidden sm:flex justify-between gap-2">
                        <span className="text-gray-500">Longitude</span>
                        <span className="font-mono text-gray-900">
                          {selectedEmployeeData.longitude?.toFixed(6) || 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-500">Last Update</span>
                        <span className="text-gray-900">
                          {selectedEmployeeData.timestamp
                            ? formatTime(selectedEmployeeData.timestamp)
                            : 'Never'}
                        </span>
                      </div>
                    </div>

                    {!selectedEmployeeData.isOnline && !selectedEmployeeData.isStale && (
                      <div className="mt-2 p-1.5 sm:p-2 rounded bg-amber-50 border border-amber-200 flex items-start gap-1">
                        <CheckCircle2 size={12} className="text-amber-600 flex-shrink-0 mt-0.5" />
                        <p className="text-[11px] sm:text-xs text-amber-700">
                          No recent fix for this employee.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Search */}
              <div className="p-2.5 sm:p-3 border-b border-gray-200 flex-shrink-0">
                <div className="relative">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    size={18}
                  />
                  <input
                    type="text"
                    placeholder="Search by name, email or code..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Employee List */}
              <div className="flex-1 lg:overflow-y-auto lg:min-h-0">
                {dropdownLoading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
                    <p className="ml-2 text-sm text-gray-600">Loading employees</p>
                  </div>
                ) : filteredEmployees.length > 0 ? (
                  filteredEmployees.map((employee) => (
                    <div
                      key={employee.employeeId}
                      onClick={() => handleEmployeeSelect(employee.employeeId)}
                      className={`p-2.5 sm:p-3 border-b border-gray-100 cursor-pointer transition border-l-4 ${
                        selectedEmployee === employee.employeeId
                          ? 'bg-blue-50 border-l-blue-500'
                          : 'hover:bg-gray-50 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* Avatar */}
                        <div className="relative flex-shrink-0">
                          {employee.employeePhoto ? (
                            <img
                              src={employee.employeePhoto}
                              alt={employee.employeeName}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gray-300 text-gray-400 flex items-center justify-center font-semibold">
                              {employee.employeeName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                              employee.isOnline
                                ? 'bg-green-500'
                                : employee.isStale
                                ? 'bg-amber-500'
                                : 'bg-gray-400'
                            }`}
                          />
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-medium text-gray-900 truncate text-sm">
                              {employee.employeeName}
                            </h4>
                            {employee.tracking?.login && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"
                                title="Login tracking active"
                              />
                            )}
                            {employee.tracking?.attendance && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0"
                                title="Attendance tracking active"
                              />
                            )}
                          </div>
                          <p className="text-xs text-gray-500 truncate">
                            {employee.employeeEmail}
                          </p>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <p className="text-[11px] text-gray-400 truncate">
                              {employee.isOnline ? (
                                <span className="text-green-600">Active now</span>
                              ) : employee.isStale ? (
                                <span className="text-amber-600">
                                  Stale - {formatTime(employee.timestamp)}
                                </span>
                              ) : (
                                <span>Last seen: {formatTime(employee.timestamp)}</span>
                              )}
                            </p>
                            <span className="text-[10px] text-gray-400 flex-shrink-0">
                              {employee.isOnline
                                ? `±${Math.round(employee.accuracy || 0)}m`
                                : employee.isStale
                                ? 'Stale'
                                : 'N/A'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-32 text-gray-500 px-4 text-center">
                    <Users size={32} className="mb-2" />
                    <p className="text-sm">No employees found</p>
                    {filteredEmployees.length === 0 && employees.length > 0 && (
                      <p className="text-xs mt-1">Try adjusting your search or filters.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 p-3 sm:p-6 overflow-y-auto">
            <GeoFenceManager />
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminTracking;

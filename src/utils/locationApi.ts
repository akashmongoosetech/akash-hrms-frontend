import API from './api';

// Types
export interface LocationData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number | null;
  heading?: number | null;
  speed?: number | null;
  timestamp?: string;
  address?: string;
  deviceInfo?: Record<string, unknown>;
  /** Which tracking condition produced this fix. */
  trackingSource?: 'login' | 'attendance';
}

export interface AttendanceSummary {
  id?: string;
  status: string;
  punchInTime: string;
  punchOutTime?: string | null;
}

export interface EmployeeLocation {
  _id: string;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  employeePhoto?: string;
  employeeCode?: string | null;
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
  isOnline: boolean;
  isStale?: boolean;
  trackingStatus?: string;
  trackingSource?: 'login' | 'attendance';
  /** Which tracking conditions are active right now. */
  tracking?: { login: boolean; attendance: boolean };
  attendance?: AttendanceSummary | null;
  /** Browser geolocation permission state reported by the employee's device. */
  permission?: string;
  department?: string;
  role?: string;
}

export interface LocationHistory {
  latitude: number;
  longitude: number;
  timestamp: string;
  accuracy: number;
}

export interface GeoFenceData {
  _id: string;
  name: string;
  centerLatitude: number;
  centerLongitude: number;
  radius: number;
  description: string;
  color: string;
  isActive: boolean;
  alertOnEnter: boolean;
  alertOnExit: boolean;
  createdBy: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface GeoFenceAlert {
  _id: string;
  employeeId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    photo?: string;
  };
  geoFenceId: {
    _id: string;
    name: string;
  };
  geoFenceName: string;
  alertType: 'ENTER' | 'EXIT';
  employeeLatitude: number;
  employeeLongitude: number;
  distance: number;
  isRead: boolean;
  isResolved: boolean;
  resolvedAt?: string;
  resolvedBy?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  notes: string;
  createdAt: string;
}

// Location API functions

// Update employee location
export const updateLocation = async (locationData: LocationData) => {
  const response = await API.post('/location/update', locationData);
  return response.data;
};

// Get my current location (for employee)
export const getMyLocation = async () => {
  const response = await API.get('/location/my-location');
  return response.data;
};

// Get all live locations (for admin)
export const getLiveLocations = async () => {
  const response = await API.get('/location/live');
  return response.data;
};

// Get employees for tracking dropdown (for admin)
// Uses the dedicated /api/location/employees endpoint which returns { success, data, pagination }
export const getEmployeesForTracking = async (params?: { search?: string; page?: number; limit?: number }) => {
  const queryParams = new URLSearchParams();
  if (params?.search) queryParams.append('search', params.search);
  if (params?.page) queryParams.append('page', String(params.page));
  if (params?.limit) queryParams.append('limit', String(params.limit));
  
  const response = await API.get(`/location/employees?${queryParams.toString()}`);
  return response.data;
};

// Get employee route history (for admin)
export const getLocationHistory = async (employeeId: string, startDate?: string, endDate?: string) => {
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);
  
  const response = await API.get(`/location/history/${employeeId}?${params.toString()}`);
  return response.data;
};

// Get single employee current location (for admin)
export const getCurrentLocation = async (employeeId: string) => {
  const response = await API.get(`/location/current/${employeeId}`);
  return response.data;
};

// Get employee location status (for admin)
export const getLocationStatus = async (employeeId: string) => {
  const response = await API.get(`/location/status/${employeeId}`);
  return response.data;
};

// ---------------------------------------------------------------------------
// Tracking lifecycle (Phase 2: independent login + attendance tracking)
// ---------------------------------------------------------------------------

export type TrackingSource = 'login' | 'attendance';

export interface TrackingSessionInfo {
  active: boolean;
  startedAt?: string;
  lastLocationAt?: string | null;
  sessionId?: string;
  punchInTime?: string | null;
  punchOutTime?: string | null;
  status?: string;
}

export interface MyTrackingStatus {
  login: TrackingSessionInfo;
  attendance: TrackingSessionInfo;
  permission: string;
  permissionUpdatedAt?: string | null;
  latest: {
    latitude: number;
    longitude: number;
    accuracy: number;
    timestamp: string;
    trackingSource: TrackingSource;
    isOnline: boolean;
    isStale: boolean;
  } | null;
}

export interface TrackingStats {
  totalEmployees: number;
  online: number;
  offline: number;
  tracked: number;
  trackedLogin: number;
  trackedAttendance: number;
  punchedIn: number;
  punchedOut: number;
  withLocation: number;
  noLocationData: number;
  permissionUnavailable: number;
  attendanceSessionsToday: number;
  freshnessThresholdMs: number;
  generatedAt: string;
}

/** Start (or re-open) a tracking session for the logged-in employee. */
export const startTrackingSession = async (source: TrackingSource, reason?: string) => {
  const response = await API.post('/location/session/start', { source, reason });
  return response.data;
};

/** Stop a tracking session (idempotent). */
export const stopTrackingSession = async (source: TrackingSource, reason?: string) => {
  const response = await API.post('/location/session/stop', { source, reason });
  return response.data;
};

/** Report the browser geolocation permission state (never a coordinate). */
export const reportLocationPermission = async (
  state: 'granted' | 'denied' | 'prompt' | 'unsupported' | 'unavailable' | 'unknown'
) => {
  const response = await API.post('/location/permission', { state });
  return response.data;
};

/** The employee's own session/permission/freshness status. */
export const getMyTrackingStatus = async () => {
  const response = await API.get('/location/tracking-status');
  return response.data as { success: boolean; data: MyTrackingStatus };
};

/** Real dashboard statistics (Admin / SuperAdmin). */
export const getTrackingStats = async () => {
  const response = await API.get('/location/stats');
  return response.data as { success: boolean; data: TrackingStats };
};

// Consent API functions

export interface LocationConsent {
  given: boolean;
  givenAt?: string | null;
  version?: string;
  ipAddress?: string;
  userAgent?: string;
}

/** Give location tracking consent. */
export const giveLocationConsent = async (version?: string) => {
  const response = await API.post('/location/consent/give', { version });
  return response.data;
};

/** Revoke location tracking consent. */
export const revokeLocationConsent = async () => {
  const response = await API.post('/location/consent/revoke');
  return response.data;
};

/** Get current location consent status. */
export const getLocationConsent = async () => {
  const response = await API.get('/location/consent');
  return response.data;
};

// GeoFence API functions

// Create geofence
export const createGeoFence = async (data: Partial<GeoFenceData>) => {
  const response = await API.post('/geofence/create', data);
  return response.data;
};

// Get all geofences
export const getGeoFences = async () => {
  const response = await API.get('/geofence');
  return response.data;
};

// Get single geofence
export const getGeoFence = async (id: string) => {
  const response = await API.get(`/geofence/${id}`);
  return response.data;
};

// Update geofence
export const updateGeoFence = async (id: string, data: Partial<GeoFenceData>) => {
  const response = await API.put(`/geofence/${id}`, data);
  return response.data;
};

// Delete geofence
export const deleteGeoFence = async (id: string) => {
  const response = await API.delete(`/geofence/${id}`);
  return response.data;
};

// Get all alerts
export const getAlerts = async (params?: { isRead?: boolean; isResolved?: boolean; employeeId?: string; geoFenceId?: string }) => {
  const queryParams = new URLSearchParams();
  if (params) {
    if (params.isRead !== undefined) queryParams.append('isRead', params.isRead.toString());
    if (params.isResolved !== undefined) queryParams.append('isResolved', params.isResolved.toString());
    if (params.employeeId) queryParams.append('employeeId', params.employeeId);
    if (params.geoFenceId) queryParams.append('geoFenceId', params.geoFenceId);
  }
  
  const response = await API.get(`/geofence/alerts?${queryParams.toString()}`);
  return response.data;
};

// Mark alert as read
export const markAlertAsRead = async (id: string) => {
  const response = await API.put(`/geofence/alerts/${id}/read`);
  return response.data;
};

// Resolve alert
export const resolveAlert = async (id: string, notes?: string) => {
  const response = await API.put(`/geofence/alerts/${id}/resolve`, { notes });
  return response.data;
};

// Get unread alert count
export const getUnreadAlertCount = async () => {
  const response = await API.get('/geofence/alerts/count');
  return response.data;
};

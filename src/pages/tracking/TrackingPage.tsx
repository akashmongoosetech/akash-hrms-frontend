import { useState, useEffect, useCallback } from 'react';
import { Card, StatusBadge, Button } from '../../components/ui';
import { useToast } from '../../components/ui/toast';
import {
  MapPin,
  Users,
  Clock,
  Shield,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Power,
  PowerOff,
  Info
} from 'lucide-react';
import { getMyLocation, getMyTrackingStatus, type MyTrackingStatus } from '../../utils/locationApi';
import useLiveTracking from '../../hooks/useLiveTracking';
import liveTrackingService from '../../services/liveTrackingService';
import { connectSocket, disconnectSocket } from '../../utils/socket';
import socket from '../../utils/socket';

interface TrackingStats {
  label: string;
  value: string | number;
  variant: 'primary' | 'secondary' | 'critical' | 'success' | 'info';
  icon: React.ComponentType;
}

const TrackingPage: React.FC = () => {
  const { notify } = useToast();
  const [myLocation, setMyLocation] = useState<any>(null);
  const [locationStatus, setLocationStatus] = useState<MyTrackingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Single app-scoped tracker: the page only reads state and toggles sessions.
  const {
    watching: isTracking,
    position: currentPosition,
    error: trackerError,
    permission: permissionStatus,
    loginActive,
    attendanceActive,
    queued,
    online,
    lastSentAt,
  } = useLiveTracking();

  // Connect socket and join own room for presence
  useEffect(() => {
    connectSocket();
    socket.emit('tracking:join');

    return () => {
      disconnectSocket();
    };
  }, []);

  // Fetch my location on mount
  const fetchMyLocation = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getMyLocation();
      if (response.success && response.data) {
        setMyLocation(response.data);
      }
    } catch (err: any) {
      // 404 simply means no fix has been stored yet — not an error state.
      if (err?.response?.status !== 404) {
        console.error('Error fetching my location:', err);
        setError(err.message || 'Failed to load location');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch the employee's own tracking status on mount.
  //
  // NOTE: this previously called `getLocationStatus()` with no argument, which
  // requested `/location/status/undefined` and always failed with a 500. The
  // employee's own status now comes from GET /location/tracking-status.
  const fetchLocationStatus = useCallback(async () => {
    try {
      const response = await getMyTrackingStatus();
      if (response.success && response.data) {
        setLocationStatus(response.data);
      }
    } catch (err: any) {
      console.error('Error fetching tracking status:', err);
    }
  }, []);

  useEffect(() => {
    fetchMyLocation();
    fetchLocationStatus();
  }, [fetchMyLocation, fetchLocationStatus]);

  // Handle location updates from the shared tracker
  useEffect(() => {
    if (currentPosition) {
      setMyLocation((prev: any) => ({
        ...prev,
        latitude: currentPosition.latitude,
        longitude: currentPosition.longitude,
        accuracy: currentPosition.accuracy,
        timestamp: currentPosition.timestamp,
        isLatest: true
      }));
    }
  }, [currentPosition]);

  // Handle tracking errors
  useEffect(() => {
    if (trackerError) {
      setError(trackerError);
    } else {
      setError(null);
    }
  }, [trackerError]);

  const handleStartTracking = async () => {
    setError(null);
    await liveTrackingService.start('login', 'manual');
    await fetchLocationStatus();
  };

  const handleStopTracking = async () => {
    // Manual pause stops BOTH conditions; the next punch-in or app reload
    // re-establishes them.
    await liveTrackingService.stopAll('manual');
    await fetchLocationStatus();
  };

  const handleRefresh = async () => {
    setError(null);
    await fetchMyLocation();
    await fetchLocationStatus();
  };

  const formatTime = (timestamp: string | Date | undefined | null) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    return date.toLocaleDateString();
  };

  const isSharingLocation = loginActive || attendanceActive;
  const permissionLabel =
    permissionStatus === 'granted' ? 'Granted' :
    permissionStatus === 'denied' ? 'Denied' :
    permissionStatus === 'prompt' ? 'Not Asked' :
    permissionStatus === 'unsupported' ? 'Unsupported' : 'Unknown';

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <Card className="p-6 mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Location Tracking</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Share your real-time location with your employer
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              disabled={loading}
            >
              <RefreshCw size={16} /> Refresh
            </Button>
          </div>
        </div>
      </Card>

      {/* Error Display */}
      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="text-red-600 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-red-800">Error</h3>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Tracking Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card className="p-5 rounded-xl shadow-soft">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isSharingLocation ? 'bg-green-50' : 'bg-blue-50'}`}>
              <MapPin size={24} className={isSharingLocation ? 'text-green-600' : 'text-blue-600'} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                Location Sharing
              </p>
              <p className="text-lg font-bold text-gray-900">
                {isSharingLocation ? 'Active' : 'Inactive'}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-5 rounded-xl shadow-soft">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
              <Clock size={24} className="text-green-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                Last Update
              </p>
              <p className="text-lg font-bold text-gray-900">
                {myLocation?.timestamp ? formatTime(myLocation.timestamp) : 'Never'}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-5 rounded-xl shadow-soft">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
              <Shield size={24} className="text-purple-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                Permission
              </p>
              <p className="text-lg font-bold text-gray-900">
                {permissionLabel}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-5 rounded-xl shadow-soft">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center">
              <CheckCircle size={24} className="text-orange-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                Accuracy
              </p>
              <p className="text-lg font-bold text-gray-900">
                {currentPosition ? `±${Math.round(currentPosition.accuracy)}m` : 'N/A'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Location Tracking Toggle */}
      <Card className="p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Location Tracking</h3>
            <p className="text-sm text-gray-500">
              {isTracking
                ? 'Your location is being shared with your employer in real time.'
                : 'Enable location sharing to allow your employer to track your location during working hours.'}
            </p>
          </div>
          <button
            onClick={isTracking ? handleStopTracking : handleStartTracking}
            className={`relative inline-flex h-10 w-20 items-center rounded-full transition-colors ${isSharingLocation ? 'bg-green-500' : 'bg-gray-300'}`}
          >
            <span
              className={`inline-block h-8 w-8 transform rounded-full bg-white transition-transform flex items-center justify-center ${isTracking ? 'translate-x-7' : 'translate-x-1'}`}
            >
              {isTracking ? (
                <PowerOff size={14} className="text-green-500" />
              ) : (
                <Power size={14} className="text-gray-400" />
              )}
            </span>
          </button>
        </div>

        {permissionStatus === 'denied' && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200">
            <div className="flex items-start gap-2">
              <AlertCircle size={16} className="text-red-600 mt-0.5" />
              <div>
                <p className="text-sm text-red-600">
                  Location permission denied. Please enable location access in your browser settings to use tracking.
                </p>
              </div>
            </div>
          </div>
        )}

        {permissionStatus === 'unsupported' && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200">
            <div className="flex items-start gap-2">
              <AlertCircle size={16} className="text-red-600 mt-0.5" />
              <div>
                <p className="text-sm text-red-600">
                  Geolocation is not supported by this browser.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Independent condition states: login tracking survives punch-out. */}
        <div className="mt-4 flex flex-wrap gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              loginActive
                ? 'border-green-200 bg-green-50 text-green-700'
                : 'border-gray-200 bg-gray-50 text-gray-500'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${loginActive ? 'bg-green-500' : 'bg-gray-400'}`} />
            Login tracking {loginActive ? 'on' : 'off'}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              attendanceActive
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : 'border-gray-200 bg-gray-50 text-gray-500'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${attendanceActive ? 'bg-blue-500' : 'bg-gray-400'}`} />
            Attendance tracking {attendanceActive ? 'on' : 'off'}
          </span>
          {!online && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Offline — {queued} fix{queued === 1 ? '' : 'es'} queued
            </span>
          )}
        </div>

        {!isTracking && (
          <div className="mt-4 p-3 rounded-lg bg-blue-50 border border-blue-200">
            <div className="flex items-start gap-2">
              <Info size={16} className="text-blue-600 mt-0.5" />
              <div>
                <p className="text-sm text-blue-700">
                  Punching in will automatically start location tracking. Punching out will stop it.
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Current Location Details */}
      {(currentPosition || myLocation) && (
        <Card className="p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Current Location</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
              <MapPin size={20} className="text-blue-600" />
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Latitude</p>
                <p className="text-sm font-medium text-gray-900">
                  {(currentPosition?.latitude ?? myLocation?.latitude)?.toFixed(6) ?? 'N/A'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
              <MapPin size={20} className="text-green-600" />
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Longitude</p>
                <p className="text-sm font-medium text-gray-900">
                  {(currentPosition?.longitude ?? myLocation?.longitude)?.toFixed(6) ?? 'N/A'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
              <Clock size={20} className="text-purple-600" />
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Accuracy</p>
                <p className="text-sm font-medium text-gray-900">
                  {`±${(currentPosition?.accuracy ?? myLocation?.accuracy ?? 0).toFixed(0)}m`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
              <RefreshCw size={20} className="text-orange-600" />
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Updated</p>
                <p className="text-sm font-medium text-gray-900">
                  {formatTime(currentPosition ? new Date().toISOString() : myLocation?.timestamp)}
                </p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Location Status from Backend */}
      {locationStatus && (
        <Card className="p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Tracking Status</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
              <span className="text-sm text-gray-500">Online Status</span>
              <StatusBadge
                status={locationStatus.latest?.isOnline ? 'online' : 'offline'}
                size="sm"
              />
            </div>
            {locationStatus.latest?.timestamp && (
              <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                <span className="text-sm text-gray-500">Last Seen</span>
                <span className="text-sm font-medium text-gray-900">
                  {formatTime(locationStatus.latest.timestamp)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
              <span className="text-sm text-gray-500">Login session</span>
              <span className="text-sm font-medium text-gray-900">
                {locationStatus.login.active
                  ? `Active since ${formatTime(locationStatus.login.startedAt)}`
                  : 'Inactive'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
              <span className="text-sm text-gray-500">Attendance session</span>
              <span className="text-sm font-medium text-gray-900">
                {locationStatus.attendance.active
                  ? `Active since ${formatTime(locationStatus.attendance.startedAt)}`
                  : locationStatus.attendance.punchInTime
                    ? `Not tracking (${formatTime(locationStatus.attendance.punchInTime)} punch-in)`
                    : 'Inactive'}
              </span>
            </div>
          </div>
        </Card>
      )}

      {/* Empty State */}
      {!currentPosition && !myLocation && !error && !loading && (
        <Card className="p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <MapPin size={32} className="text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Location Data</h3>
          <p className="text-sm text-gray-500 mb-6">
            Start location tracking to share your location with your employer.
          </p>
          <Button variant="primary" onClick={handleStartTracking} disabled={permissionStatus === 'denied'}>
            {permissionStatus === 'denied' ? 'Permission Denied' : 'Start Tracking'}
          </Button>
        </Card>
      )}
    </div>
  );
};

export default TrackingPage;

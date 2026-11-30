import { useEffect, useRef, useState, useCallback } from 'react';
import { updateLocation } from '../../utils/locationApi';
import toast from 'react-hot-toast';

interface Position {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number | null;
  heading?: number | null;
  speed?: number | null;
  timestamp: string;
}

// Custom hook for location tracking
export const useLocationTracker = (
  isTracking: boolean,
  updateInterval: number = 15000
) => {
  const watchIdRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const retryCountRef = useRef<number>(0);
  const maxRetries = 3;
  const lastSentPositionRef = useRef<Position | null>(null);
  const isOnlineRef = useRef<boolean>(true);
  const [currentPosition, setCurrentPosition] = useState<Position | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<string | null>(null);

  // Calculate distance between two coordinates (Haversine formula)
  const calculateDistance = useCallback((lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }, []);

  // Check and request geolocation permission
  const checkPermission = useCallback(async (): Promise<boolean> => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      setPermissionStatus('unsupported');
      return false;
    }

    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      setPermissionStatus(permission.state);

      permission.addEventListener('change', () => {
        setPermissionStatus(permission.state);
      });

      if (permission.state === 'denied') {
        setError('Location permission denied. Please enable location access in your browser settings.');
        return false;
      }

      if (permission.state === 'blocked') {
        setError('Location permission permanently blocked. Change settings in your browser.');
        return false;
      }

      return true;
    } catch (err) {
      console.error('Error checking permission:', err);
      return true;
    }
  }, []);

  // Get current position
  const getCurrentPosition = useCallback(async (): Promise<Position | null> => {
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const pos: Position = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude || null,
            heading: position.coords.heading || null,
            speed: position.coords.speed || null,
            timestamp: new Date().toISOString()
          };
          setCurrentPosition(pos);
          resolve(pos);
        },
        (err) => {
          console.error('Error getting current position:', err);
          setError(`Failed to get location: ${err.message}`);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 10000
        }
      );
    });
  }, []);

  // Send location to backend with retry logic
  const sendLocation = useCallback(async (position: Position) => {
    // Check if position changed significantly (> 10 meters)
    const lastPos = lastSentPositionRef.current;
    if (lastPos) {
      const distance = calculateDistance(
        lastPos.latitude,
        lastPos.longitude,
        position.latitude,
        position.longitude
      );

      // Only send if moved more than 10 meters
      if (distance < 10) {
        console.log('Position not changed significantly, skipping update');
        return;
      }
    }

    // Reject poor accuracy (> 100m)
    if (position.accuracy > 100) {
      console.log('GPS accuracy too poor, skipping update', position.accuracy);
      return;
    }

    let retries = 0;
    const sendWithRetry = async (): Promise<void> => {
      try {
        await updateLocation({
          latitude: position.latitude,
          longitude: position.longitude,
          accuracy: position.accuracy,
          altitude: position.altitude,
          heading: position.heading,
          speed: position.speed,
          timestamp: position.timestamp
        });

        lastSentPositionRef.current = position;
        retryCountRef.current = 0;
        console.log('Location sent successfully');
      } catch (err: any) {
        retries++;
        console.error(`Error sending location (attempt ${retries}):`, err);

        if (retries <= maxRetries) {
          const backoffDelay = Math.pow(2, retries) * 1000;
          console.log(`Retrying in ${backoffDelay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, backoffDelay));
          return sendWithRetry();
        }

        setError(`Failed to send location after ${maxRetries} retries`);
        toast.error('Failed to send location updates. Check your connection.');
      }
    };

    await sendWithRetry();
  }, [calculateDistance, updateLocation]);

  // Start watching position
  const startTracking = useCallback(async () => {
    const hasPermission = await checkPermission();
    if (!hasPermission) return;

    // First, get initial position
    const initialPosition = await getCurrentPosition();
    if (initialPosition) {
      await sendLocation(initialPosition);
    }

    // Start watching position (continuous tracking)
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const pos: Position = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          altitude: position.coords.altitude || null,
          heading: position.coords.heading || null,
          speed: position.coords.speed || null,
          timestamp: new Date().toISOString()
        };
        setCurrentPosition(pos);
        sendLocation(pos);
      },
      (err) => {
        console.error('Watch position error:', err);
        setError(`Location error: ${err.message}`);
        if (err.code === err.PERMISSION_DENIED) {
          setPermissionStatus('denied');
          setError('Location permission denied. Tracking stopped.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setPermissionStatus('unavailable');
          setError('Location services unavailable.');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000
      }
    );

    // Periodic heartbeat update (backup to watchPosition)
    intervalRef.current = setInterval(async () => {
      if (!navigator.onLine) {
        console.log('Browser is offline, skipping location update');
        return;
      }
      const pos = await getCurrentPosition();
      if (pos) {
        await sendLocation(pos);
      }
    }, updateInterval);

    console.log('Location tracking started');
    toast.success('Location tracking started');
  }, [checkPermission, getCurrentPosition, sendLocation, updateInterval]);

  // Stop watching position
  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    retryCountRef.current = 0;
    lastSentPositionRef.current = null;
    setCurrentPosition(null);
    setError(null);
    console.log('Location tracking stopped');
    toast.success('Location tracking stopped');
  }, []);

  // Handle tracking state changes
  useEffect(() => {
    if (isTracking) {
      startTracking();
    } else {
      stopTracking();
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isTracking, startTracking, stopTracking]);

  // Handle browser tab visibility changes
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        console.log('Tab hidden, reducing tracking frequency');
      } else {
        console.log('Tab visible, resuming normal tracking');
      }
    };

    const handleOnline = () => {
      isOnlineRef.current = true;
      console.log('Browser back online');
    };

    const handleOffline = () => {
      isOnlineRef.current = false;
      console.log('Browser went offline');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return {
    currentPosition,
    isTracking,
    error,
    permissionStatus,
    startTracking,
    stopTracking,
    refreshLocation: getCurrentPosition
  };
};

export default useLocationTracker;

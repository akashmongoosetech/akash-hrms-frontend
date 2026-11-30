import { useState, useEffect, useCallback, useRef } from 'react';
import {
  GoogleMap,
  useJsApiLoader,
  Marker,
  Polyline,
  Circle,
  InfoWindow,
  LoadingElement
} from '@react-google-maps/api';
import {
  getLiveLocations,
  getGeoFences,
  getLocationHistory,
  EmployeeLocation,
  GeoFenceData,
  LocationHistory
} from '../../utils/locationApi';
import socket, { connectSocket } from '../../utils/socket';

// Google Maps configuration
const mapContainerStyle = {
  width: '100%',
  height: '100%'
};

const defaultCenter = {
  lat: 23.0225,
  lng: 72.5714 // Default to Ahmedabad, India
};

const mapOptions = {
  disableDefaultUI: false,
  zoomControl: true,
  streetViewControl: false,
  mapTypeControl: true,
  fullscreenControl: true,
  styles: [
    {
      featureType: 'poi',
      elementType: 'labels',
      stylers: [{ visibility: 'off' }]
    }
  ]
};

interface EmployeeMapProps {
  selectedEmployeeId?: string;
  onEmployeeSelect?: (employeeId: string) => void;
  showRoutes?: boolean;
  showGeoFences?: boolean;
}

const EmployeeMap: React.FC<EmployeeMapProps> = ({
  selectedEmployeeId,
  onEmployeeSelect,
  showRoutes = true,
  showGeoFences = true
}) => {
  const [employees, setEmployees] = useState<EmployeeLocation[]>([]);
  const [geoFences, setGeoFences] = useState<GeoFenceData[]>([]);
  const [routeHistory, setRouteHistory] = useState<LocationHistory[]>([]);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState(defaultCenter);
  const [zoom, setZoom] = useState(12);
  const [infoWindowPos, setInfoWindowPos] = useState<{ lat: number; lng: number } | null>(null);
  const [infoWindowEmployee, setInfoWindowEmployee] = useState<EmployeeLocation | null>(null);
  const socketListenerRef = useRef<boolean>(false);

  const googleMapsKey = (import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY || '';

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: googleMapsKey,
    libraries: ['geometry']
  });

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    return date.toLocaleDateString();
  };

  // Fetch initial data
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch live locations
      const locationsResponse = await getLiveLocations();
      if (locationsResponse.success) {
        setEmployees(locationsResponse.data);

        // Center map on selected employee if available
        if (selectedEmployeeId) {
          const selectedEmployee = locationsResponse.data.find((e: EmployeeLocation) => e.employeeId === selectedEmployeeId);
          if (selectedEmployee) {
            setMapCenter({ lat: selectedEmployee.latitude, lng: selectedEmployee.longitude });
            setZoom(15);
          }
        } else if (locationsResponse.data.length > 0) {
          // Center map on first online employee if no selected employee
          const onlineEmployees = locationsResponse.data.filter((e: EmployeeLocation) => e.isOnline);
          if (onlineEmployees.length > 0) {
            setMapCenter({ lat: onlineEmployees[0].latitude, lng: onlineEmployees[0].longitude });
          } else {
            setMapCenter({ lat: locationsResponse.data[0].latitude, lng: locationsResponse.data[0].longitude });
          }
        }
      }

      // Fetch geofences
      if (showGeoFences) {
        const geoFencesResponse = await getGeoFences();
        if (geoFencesResponse.success) {
          setGeoFences(geoFencesResponse.data);
        }
      }

      setLoading(false);
    } catch (err: any) {
      console.error('Error fetching data:', err);
      setError(err.message || 'Failed to fetch data');
      setLoading(false);
    }
  }, [showGeoFences, selectedEmployeeId]);

  // Fetch route history for selected employee
  const fetchRouteHistory = useCallback(async (employeeId: string) => {
    try {
      const response = await getLocationHistory(employeeId);
      if (response.success) {
        setRouteHistory(response.data || []);
      }
    } catch (err) {
      console.error('Error fetching route history:', err);
    }
  }, []);

  // Handle employee selection
  useEffect(() => {
    if (selectedEmployeeId) {
      fetchRouteHistory(selectedEmployeeId);

      const employee = employees.find(e => e.employeeId === selectedEmployeeId);
      if (employee) {
        setMapCenter({ lat: employee.latitude, lng: employee.longitude });
        setZoom(15);
      } else {
        const onlineEmployees = employees.filter((e: EmployeeLocation) => e.isOnline);
        if (onlineEmployees.length > 0) {
          setMapCenter({ lat: onlineEmployees[0].latitude, lng: onlineEmployees[0].longitude });
          setZoom(12);
        }
      }
    } else {
      setRouteHistory([]);
    }
  }, [selectedEmployeeId, fetchRouteHistory, employees]);

  // Connect socket on mount
  useEffect(() => {
    connectSocket();
    return () => {
      // Don't disconnect on unmount - shared socket instance
    };
  }, []);

  // Initial data fetch
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Socket.io real-time updates (prevent duplicate listeners)
  useEffect(() => {
    if (!isLoaded || socketListenerRef.current) return;

    const handleLocationUpdate = (data: any) => {
      setEmployees((prev) => {
        const existingIndex = prev.findIndex((e) => e.employeeId === data.employeeId);

        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            latitude: data.location.latitude,
            longitude: data.location.longitude,
            accuracy: data.location.accuracy,
            altitude: data.location.altitude,
            heading: data.location.heading,
            speed: data.location.speed,
            timestamp: data.location.timestamp,
            isOnline: true,
            trackingStatus: data.location.trackingStatus || 'Active'
          };
          return updated;
        } else {
          return [...prev, {
            _id: data.employeeId,
            employeeId: data.employeeId,
            employeeName: `${data.employee?.firstName || ''} ${data.employee?.lastName || ''}`.trim() || 'Unknown Employee',
            employeeEmail: data.employee?.email || '',
            employeePhoto: data.employee?.photo,
            latitude: data.location.latitude,
            longitude: data.location.longitude,
            accuracy: data.location.accuracy,
            altitude: data.location.altitude || 0,
            heading: data.location.heading || 0,
            speed: data.location.speed || 0,
            timestamp: data.location.timestamp,
            isOnline: true,
            trackingStatus: data.location.trackingStatus || 'Active'
          }];
        }
      });

      if (data.alerts && data.alerts.length > 0) {
        data.alerts.forEach((alert: any) => {
          console.log('GeoFence Alert:', alert);
        });
      }
    };

    socket.on('tracking:location:update', handleLocationUpdate);
    socketListenerRef.current = true;

    return () => {
      socket.off('tracking:location:update', handleLocationUpdate);
      socketListenerRef.current = false;
    };
  }, [isLoaded]);

  // Periodic refresh
  useEffect(() => {
    const interval = setInterval(() => {
      fetchData();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchData]);

  const onMapLoad = (mapInstance: google.maps.Map) => {
    setMap(mapInstance);
  };

  if (loadError) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100">
        <div className="text-center p-4">
          <p className="text-red-500">Error loading Google Maps</p>
          <p className="text-sm text-gray-500">{loadError.message}</p>
        </div>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading map...</p>
        </div>
      </div>
    );
  }

  const hasEmployees = employees.length > 0;
  const onlineCount = employees.filter((e) => e.isOnline).length;

  return (
    <div className="relative w-full h-full">
      {/* Empty State */}
      {!hasEmployees && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50">
          <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center mb-4">
            <MapPinOffIcon />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Employees Tracking</h3>
          <p className="text-sm text-gray-500 mb-4">
            No employee location data is currently available. Employees will appear here once they punch in and authorize location tracking.
          </p>
          {onlineCount === 0 && hasEmployees === false && (
            <p className="text-xs text-gray-400">Ask employees to punch in and enable location sharing.</p>
          )}
        </div>
      )}

      {/* Map */}
      <GoogleMap
        mapContainerStyle={mapContainerStyle}
        center={mapCenter}
        zoom={zoom}
        onLoad={onMapLoad}
        options={mapOptions}
      >
        {/* Employee Markers */}
        {employees.map((employee) => {
          const isSelected = employee.employeeId === selectedEmployeeId;
          const isOnline = employee.isOnline;
          const accuracy = employee.accuracy || 0;
          const isStale = employee.trackingStatus === 'Stale' || !employee.isOnline;

          const markerColor = isStale ? '#9ca3af' : isOnline ? '#22c55e' : '#f59e0b';

          return (
            <Marker
              key={employee.employeeId}
              position={{ lat: employee.latitude, lng: employee.longitude }}
              onClick={() => {
                onEmployeeSelect?.(employee.employeeId);
                setInfoWindowPos({ lat: employee.latitude, lng: employee.longitude });
                setInfoWindowEmployee(employee);
              }}
              icon={{
                url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
                  <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="${markerColor}" stroke="white" stroke-width="2">
                    <circle cx="12" cy="12" r="8"/>
                    <circle cx="12" cy="12" r="3" fill="white"/>
                    ${isSelected ? '<path d="M12 6v6l4 2" stroke="white" stroke-width="2" stroke-linecap="round"/><path d="M12 6v6l-4 2" stroke="white" stroke-width="2" stroke-linecap="round"/>' : ''}
                  </svg>
                `)}`,
                scaledSize: new google.maps.Size(isSelected ? 40 : 32, isSelected ? 40 : 32),
                anchor: new google.maps.Point(isSelected ? 20 : 16, isSelected ? 20 : 16)
              }}
              title={employee.employeeName}
            />
          );
        })}

        {/* Accuracy Circles */}
        {employees.map((employee) => {
          if (!employee.isOnline || !employee.latitude || !employee.longitude) return null;
          const accuracy = employee.accuracy || 0;
          return (
            <Circle
              key={`accuracy-${employee.employeeId}`}
              center={{ lat: employee.latitude, lng: employee.longitude }}
              radius={accuracy > 0 ? accuracy : 10}
              options={{
                fillColor: '#22c55e',
                fillOpacity: 0.15,
                strokeColor: '#22c55e',
                strokeOpacity: 0.5,
                strokeWeight: 1
              }}
            />
          );
        })}

        {/* Route History Polyline */}
        {showRoutes && routeHistory.length > 0 && (
          <Polyline
            path={routeHistory.map((loc) => ({ lat: loc.latitude, lng: loc.longitude }))}
            options={{
              strokeColor: '#3b82f6',
              strokeOpacity: 0.7,
              strokeWeight: 3
            }}
          />
        )}

        {/* GeoFence Circles */}
        {showGeoFences &&
          geoFences.map((fence) => (
            fence.isActive && (
              <Circle
                key={fence._id}
                center={{ lat: fence.centerLatitude, lng: fence.centerLongitude }}
                radius={fence.radius}
                options={{
                  fillColor: fence.color,
                  fillOpacity: 0.2,
                  strokeColor: fence.color,
                  strokeOpacity: 0.8,
                  strokeWeight: 2
                }}
              />
            )
          ))}

        {/* Info Window */}
        {infoWindowPos && infoWindowEmployee && (
          <InfoWindow
            position={infoWindowPos}
            onCloseClick={() => {
              setInfoWindowPos(null);
              setInfoWindowEmployee(null);
            }}
          >
            <div className="p-2 min-w-[200px]">
              <div className="flex items-start gap-2 mb-2">
                {infoWindowEmployee.employeePhoto ? (
                  <img
                    src={infoWindowEmployee.employeePhoto}
                    alt={infoWindowEmployee.employeeName}
                    className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gray-300 flex items-center justify-center text-gray-500 font-medium text-sm">
                    {infoWindowEmployee.employeeName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-gray-900 text-sm">{infoWindowEmployee.employeeName}</h4>
                  <p className="text-xs text-gray-500 truncate">ID: {infoWindowEmployee.employeeId}</p>
                  {infoWindowEmployee.department && (
                    <p className="text-xs text-gray-500">{infoWindowEmployee.department}</p>
                  )}
                </div>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-500">Status:</span>
                  <span className={`font-medium ${infoWindowEmployee.isOnline ? 'text-green-600' : 'text-gray-500'}`}>
                    {infoWindowEmployee.isOnline ? 'Online' : infoWindowEmployee.trackingStatus === 'Stale' ? 'Stale' : 'Offline'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Latitude:</span>
                  <span className="font-mono text-[10px]">{infoWindowEmployee.latitude.toFixed(6)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Longitude:</span>
                  <span className="font-mono text-[10px]">{infoWindowEmployee.longitude.toFixed(6)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Accuracy:</span>
                  <span className="font-mono text-[10px]">±{Math.round(infoWindowEmployee.accuracy)}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Updated:</span>
                  <span className="font-mono text-[10px]">{formatTime(infoWindowEmployee.timestamp)}</span>
                </div>
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Loading overlay */}
      {loading && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-white px-4 py-2 rounded-lg shadow-md">
          <span className="text-sm text-gray-600">Updating locations...</span>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-red-100 border border-red-400 px-4 py-2 rounded-lg">
          <span className="text-sm text-red-600">{error}</span>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white p-3 rounded-lg shadow-md">
        <h4 className="text-xs font-semibold mb-2 text-gray-700">Legend</h4>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
          <span className="text-[10px] text-gray-600">Online</span>
        </div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
          <span className="text-[10px] text-gray-600">Idle</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-gray-400"></span>
          <span className="text-[10px] text-gray-600">Offline/Stale</span>
        </div>
      </div>
    </div>
  );
};

// Small inline icon component for empty state
const MapPinOffIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="text-gray-500">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
    <circle cx="12" cy="10" r="3"></circle>
    <path d="M9 14l2 2 4-4"></path>
  </svg>
);

export default EmployeeMap;

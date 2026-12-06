import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  GoogleMap,
  useJsApiLoader,
  Marker,
  Polyline,
  Circle,
  InfoWindow
} from '@react-google-maps/api';
import {
  getGeoFences,
  getLocationHistory,
  EmployeeLocation,
  GeoFenceData,
  LocationHistory
} from '../../utils/locationApi';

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
  /**
   * Live employees, owned by AdminTracking (the single state owner).
   *
   * The map never fetches `/location/live` itself and never registers its own
   * socket listener — otherwise two listeners double-updated two copies of the
   * same state and markers could disagree with the sidebar list.
   */
  employees: EmployeeLocation[];
  loading?: boolean;
  selectedEmployeeId?: string;
  onEmployeeSelect?: (employeeId: string) => void;
  showRoutes?: boolean;
  showGeoFences?: boolean;
}

const formatTime = (timestamp: string) => {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
  return date.toLocaleDateString();
};

/**
 * Marker icon, memoized per (color, selected) pair.
 *
 * Building the SVG string + `google.maps.Symbol` on every render (and on
 * every socket update) churned the map's icon cache; markers flickered while
 * locations streamed in.
 */
const iconCache = new Map<string, google.maps.Symbol>();
const buildIcon = (color: string, selected: boolean): google.maps.Symbol => {
  const key = `${color}:${selected ? 'sel' : 'def'}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const size = selected ? 40 : 32;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2">
      <circle cx="12" cy="12" r="8"/>
      <circle cx="12" cy="12" r="3" fill="white"/>
      ${selected ? '<path d="M12 6v6l4 2" stroke="white" stroke-width="2" stroke-linecap="round"/><path d="M12 6v6l-4 2" stroke="white" stroke-width="2" stroke-linecap="round"/>' : ''}
    </svg>`;

  const symbol: google.maps.Symbol = {
    path: `M0,0`, // placeholder, replaced below via icon object
    // The SVG URL form is used instead of `path`; declared as a Symbol-shaped
    // object so the Google Maps typings stay happy.
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(size, size),
    anchor: new google.maps.Point(size / 2, size / 2),
    fillColor: color,
    fillOpacity: 1,
    strokeWeight: 1,
    strokeColor: color
  } as unknown as google.maps.Symbol;

  iconCache.set(key, symbol);
  return symbol;
};

const markerColorFor = (employee: EmployeeLocation): string => {
  if (employee.isOnline && !employee.isStale) return '#22c55e';
  if (employee.isStale) return '#9ca3af';
  return '#f59e0b';
};

const EmployeeMap: React.FC<EmployeeMapProps> = ({
  employees,
  loading: externalLoading = false,
  selectedEmployeeId,
  onEmployeeSelect,
  showRoutes = true,
  showGeoFences = true
}) => {
  const [geoFences, setGeoFences] = useState<GeoFenceData[]>([]);
  const [routeHistory, setRouteHistory] = useState<LocationHistory[]>([]);
  const [mapCenter, setMapCenter] = useState(defaultCenter);
  const [zoom, setZoom] = useState(12);
  const [infoWindowPos, setInfoWindowPos] = useState<{ lat: number; lng: number } | null>(null);
  const [infoWindowEmployee, setInfoWindowEmployee] = useState<EmployeeLocation | null>(null);
  const centeredOnceRef = useRef(false);

  const googleMapsKey = (import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY || '';

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: googleMapsKey,
    libraries: ['geometry']
  });

  // Geofences change rarely: fetch on mount / when the toggle flips.
  useEffect(() => {
    if (!showGeoFences) return;
    let cancelled = false;
    getGeoFences()
      .then((response) => {
        if (!cancelled && response.success) setGeoFences(response.data);
      })
      .catch((err) => {
        console.error('Error fetching geofences:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [showGeoFences]);

  // Center once on the first available employee (never on every update —
  // that would fight the admin while they pan the map).
  useEffect(() => {
    if (centeredOnceRef.current || employees.length === 0) return;
    centeredOnceRef.current = true;
    const target = employees.find((e) => e.isOnline) || employees[0];
    if (typeof target.latitude === 'number' && typeof target.longitude === 'number') {
      setMapCenter({ lat: target.latitude, lng: target.longitude });
      setZoom(12);
    }
  }, [employees]);

  // Route history for the selected employee.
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

  useEffect(() => {
    if (selectedEmployeeId) {
      fetchRouteHistory(selectedEmployeeId);
      const employee = employees.find((e) => e.employeeId === selectedEmployeeId);
      if (employee && typeof employee.latitude === 'number') {
        setMapCenter({ lat: employee.latitude, lng: employee.longitude });
        setZoom(15);
      }
    } else {
      setRouteHistory([]);
    }
    // Intentionally NOT depending on `employees`: re-centering on every live
    // update would yank the map away from wherever the admin is looking.
    // Selection changes still re-center (handled above via selectedEmployeeId).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEmployeeId, fetchRouteHistory]);

  const onMapLoad = (_mapInstance: google.maps.Map) => {
    // Kept for future use (e.g. programmatic pan). The map instance is not
    // stored: centering is driven entirely by state.
  };

  // Keep the open popup in sync with streamed updates instead of showing a
  // frozen snapshot from when it was opened.
  const liveInfoEmployee = useMemo(() => {
    if (!infoWindowEmployee) return null;
    return employees.find((e) => e.employeeId === infoWindowEmployee.employeeId) || infoWindowEmployee;
  }, [infoWindowEmployee, employees]);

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
          <p className="mt-2 text-gray-500">Loading map...</p>
        </div>
      </div>
    );
  }

  const hasEmployees = employees.length > 0;

  return (
    <div className="relative w-full h-full">
      {/* Empty State */}
      {!hasEmployees && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50 z-10">
          <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center mb-4">
            <MapPinOffIcon />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Employees Tracking</h3>
          <p className="text-sm text-gray-500 mb-4 px-6 text-center">
            No employee location data is currently available. Employees appear here as soon as
            they log in and authorize location tracking.
          </p>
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
          if (typeof employee.latitude !== 'number' || typeof employee.longitude !== 'number') {
            return null;
          }
          const isSelected = employee.employeeId === selectedEmployeeId;
          const color = markerColorFor(employee);

          return (
            <Marker
              key={employee.employeeId}
              position={{ lat: employee.latitude, lng: employee.longitude }}
              onClick={() => {
                onEmployeeSelect?.(employee.employeeId);
                setInfoWindowPos({ lat: employee.latitude, lng: employee.longitude });
                setInfoWindowEmployee(employee);
              }}
              icon={buildIcon(color, isSelected) as any}
              title={employee.employeeName}
              zIndex={isSelected ? 20 : 10}
            />
          );
        })}

        {/* Accuracy Circles */}
        {employees.map((employee) => {
          if (!employee.isOnline || typeof employee.latitude !== 'number') return null;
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
        {infoWindowPos && liveInfoEmployee && (
          <InfoWindow
            position={infoWindowPos}
            onCloseClick={() => {
              setInfoWindowPos(null);
              setInfoWindowEmployee(null);
            }}
          >
            <div className="p-2 min-w-[220px]">
              <div className="flex items-start gap-2 mb-2">
                {liveInfoEmployee.employeePhoto ? (
                  <img
                    src={liveInfoEmployee.employeePhoto}
                    alt={liveInfoEmployee.employeeName}
                    className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gray-300 flex items-center justify-center text-gray-500 font-medium text-sm">
                    {liveInfoEmployee.employeeName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-gray-900 text-sm">{liveInfoEmployee.employeeName}</h4>
                  {liveInfoEmployee.employeeCode && (
                    <p className="text-xs text-gray-500">Code: {liveInfoEmployee.employeeCode}</p>
                  )}
                  {liveInfoEmployee.department && (
                    <p className="text-xs text-gray-500">{liveInfoEmployee.department}</p>
                  )}
                  {liveInfoEmployee.role && (
                    <p className="text-[11px] text-gray-400">{liveInfoEmployee.role}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-500">Status:</span>
                  <span className={`font-medium ${liveInfoEmployee.isOnline ? 'text-green-600' : liveInfoEmployee.isStale ? 'text-amber-600' : 'text-gray-500'}`}>
                    {liveInfoEmployee.isOnline ? 'Online' : liveInfoEmployee.isStale ? 'Stale' : 'Offline'}
                  </span>
                </div>

                {/* Independent tracking conditions */}
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Login tracking:</span>
                  <span className={`font-medium ${liveInfoEmployee.tracking?.login ? 'text-blue-600' : 'text-gray-400'}`}>
                    {liveInfoEmployee.tracking?.login ? 'Active' : 'Off'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Attendance:</span>
                  <span className={`font-medium ${liveInfoEmployee.tracking?.attendance ? 'text-indigo-600' : 'text-gray-400'}`}>
                    {liveInfoEmployee.tracking?.attendance
                      ? 'Tracking'
                      : liveInfoEmployee.attendance?.status === 'punched-in'
                        ? 'Punched in'
                        : 'Off'}
                  </span>
                </div>

                {liveInfoEmployee.permission && (
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Permission:</span>
                    <span className={`font-medium ${
                      liveInfoEmployee.permission === 'granted'
                        ? 'text-green-600'
                        : liveInfoEmployee.permission === 'denied'
                          ? 'text-red-600'
                          : 'text-gray-500'
                    }`}>
                      {liveInfoEmployee.permission}
                    </span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-gray-500">Coordinates:</span>
                  <span className="font-mono text-[10px]">
                    {Number(liveInfoEmployee.latitude).toFixed(6)}, {Number(liveInfoEmployee.longitude).toFixed(6)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Accuracy:</span>
                  <span className="font-mono text-[10px]">±{Math.round(liveInfoEmployee.accuracy || 0)}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Updated:</span>
                  <span className="font-mono text-[10px]">{formatTime(liveInfoEmployee.timestamp)}</span>
                </div>
                {liveInfoEmployee.attendance?.punchInTime && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Punch in:</span>
                    <span className="font-mono text-[10px]">{formatTime(liveInfoEmployee.attendance.punchInTime)}</span>
                  </div>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Loading overlay */}
      {externalLoading && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-white px-4 py-2 rounded-lg shadow-md">
          <span className="text-sm text-gray-600">Updating locations...</span>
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
          <span className="text-[10px] text-gray-600">Idle / no fix yet</span>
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

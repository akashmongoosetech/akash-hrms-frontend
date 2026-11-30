import { useState, useEffect, useCallback, useRef } from 'react';
import EmployeeMap from '../../components/tracking/EmployeeMap';
import GeoFenceManager from '../../components/tracking/GeoFenceManager';
import {
  getLiveLocations,
  getGeoFences,
  getUnreadAlertCount,
  getEmployeesForTracking,
  EmployeeLocation,
  GeoFenceData
} from '../../utils/locationApi';
import { connectSocket, disconnectSocket } from '../../utils/socket';
import socket from '../../utils/socket';
import { MapPin, Users, AlertTriangle, Settings, Search, RefreshCw, Filter, Clock, CheckCircle2 } from 'lucide-react';

interface DropdownEmployee {
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  employeePhoto?: string;
  isOnline: boolean;
  isStale?: boolean;
  trackingStatus?: string;
  accuracy?: number;
  timestamp?: string;
  department?: string;
  role?: string;
}

const AdminTracking: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'map' | 'geofences'>('map');
  const [liveLocations, setLiveLocations] = useState<EmployeeLocation[]>([]);
  const [geoFences, setGeoFences] = useState<GeoFenceData[]>([]);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [employees, setEmployees] = useState<DropdownEmployee[]>([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const socketListenerRef = useRef<boolean>(false);

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    return date.toLocaleDateString();
  };

  // Fetch live locations from backend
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

  // Fetch employees for dropdown from backend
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
          isOnline: emp.isOnline !== undefined ? emp.isOnline : false,
          isStale: emp.isStale || false,
          trackingStatus: emp.trackingStatus || null,
          accuracy: emp.accuracy,
          timestamp: emp.timestamp,
          department: emp.department || '',
          role: emp.role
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

  useEffect(() => {
    // Connect to Socket.IO and join tracking room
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

    return () => {
      socket.off('tracking:location:update');
      socket.off('connect');
      disconnectSocket();
    };
  }, [fetchLiveLocations, fetchEmployees]);

  // Handle real-time location updates via Socket.IO (prevent duplicate listeners)
  useEffect(() => {
    if (socketListenerRef.current) return;

    const handleLocationUpdate = (data: any) => {
      console.log('Real-time location update received:', data.employeeId);

      setLiveLocations((prev) => {
        const existingIndex = prev.findIndex((e) => e.employeeId === data.employeeId);

        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            latitude: data.location.latitude,
            longitude: data.location.longitude,
            accuracy: data.location.accuracy,
            timestamp: data.location.timestamp,
            isOnline: true,
            isStale: false,
            trackingStatus: data.location.trackingStatus || 'Active'
          };
          return updated;
        } else {
          return [...prev, {
            _id: data.employeeId,
            employeeId: data.employeeId,
            employeeName: data.employee?.firstName
              ? `${data.employee.firstName} ${data.employee.lastName || ''}`.trim()
              : 'Unknown Employee',
            employeeEmail: data.employee?.email || '',
            employeePhoto: data.employee?.photo,
            latitude: data.location.latitude,
            longitude: data.location.longitude,
            accuracy: data.location.accuracy,
            timestamp: data.location.timestamp,
            isOnline: true,
            isStale: false,
            trackingStatus: data.location.trackingStatus || 'Active'
          }];
        }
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
            trackingStatus: data.location.trackingStatus || 'Active'
          };
          return updated;
        }
        return prev;
      });
    };

    socket.on('tracking:location:update', handleLocationUpdate);
    socketListenerRef.current = true;

    return () => {
      socket.off('tracking:location:update', handleLocationUpdate);
      socketListenerRef.current = false;
    };
  }, []);

  const handleEmployeeSelect = (employeeId: string) => {
    setSelectedEmployee(employeeId);
  };

  // Get unique departments from employees
  const departments = Array.from(
    new Set(employees.map((emp) => emp.department).filter(Boolean))
  ).sort();

  // Filter employees based on search term, department, and status
  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch =
      emp.employeeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.employeeEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.employeeId.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDepartment =
      !departmentFilter || emp.department === departmentFilter;

    let matchesStatus = true;
    if (statusFilter === 'online') {
      matchesStatus = emp.isOnline && !emp.isStale;
    } else if (statusFilter === 'offline') {
      matchesStatus = !emp.isOnline && !emp.isStale;
    } else if (statusFilter === 'stale') {
      matchesStatus = emp.isStale;
    }

    return matchesSearch && matchesDepartment && matchesStatus;
  });

  const onlineCount = liveLocations.filter((e) => e.isOnline && !e.isStale).length;
  const offlineCount = liveLocations.filter((e) => !e.isOnline).length;
  const staleCount = liveLocations.filter((e) => e.isStale).length;
  const totalCount = liveLocations.length;

  const selectedEmployeeData = employees.find((e) => e.employeeId === selectedEmployee) ||
    liveLocations.find((e) => e.employeeId === selectedEmployee);

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-gray-800">Employee Tracking</h1>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1 text-green-600">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                {onlineCount} Online
              </span>
              <span className="flex items-center gap-1 text-amber-600">
                <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                {staleCount} Stale
              </span>
              <span className="flex items-center gap-1 text-gray-500">
                <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                {offlineCount} Offline
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Total Count */}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg text-sm">
              <span className="text-gray-500">Total:</span>
              <span className="font-semibold text-gray-900">{totalCount}</span>
            </div>

            {/* Alerts Badge */}
            {unreadAlerts > 0 && (
              <button
                onClick={() => setActiveTab('geofences')}
                className="relative p-2 text-red-500 hover:bg-red-50 rounded-lg"
              >
                <AlertTriangle size={24} />
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {unreadAlerts}
                </span>
              </button>
            )}

            {/* Refresh Button */}
            <button
              onClick={() => {
                fetchLiveLocations();
                fetchEmployees();
              }}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              title="Refresh"
            >
              <RefreshCw size={24} />
            </button>

            {/* Tab Switcher */}
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setActiveTab('map')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md transition ${activeTab === 'map' ? 'bg-white shadow text-blue-600' : 'text-gray-600'}`}
              >
                <MapPin size={18} />
                Live Map
              </button>
              <button
                onClick={() => setActiveTab('geofences')}
                className={`flex items-center gap-2 px-4 py-2 rounded-md transition ${activeTab === 'geofences' ? 'bg-white shadow text-blue-600' : 'text-gray-600'}`}
              >
                <Settings size={18} />
                Geo-Fences
              </button>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-2 bg-white rounded-lg border px-3 py-1.5">
              <Filter className="text-gray-400" size={16} />
              <select
                onChange={(e) => setStatusFilter(e.target.value)}
                value={statusFilter}
                className="pl-2 pr-2 py-1.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="online">Online</option>
                <option value="stale">Stale</option>
                <option value="offline">Offline</option>
              </select>
            </div>

            {/* Department Filter */}
            {departments.length > 0 && (
              <div className="flex items-center gap-2 bg-white rounded-lg border px-3 py-1.5">
                <Search className="text-gray-400" size={16} />
                <select
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  value={departmentFilter}
                  className="pl-2 pr-2 py-1.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            <div className="flex items-center gap-2 bg-white rounded-lg border px-3 py-1.5">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
              <select
                onChange={(e) => {
                  const value = e.target.value;
                  if (value) {
                    handleEmployeeSelect(value);
                  }
                }}
                value={selectedEmployee || ''}
                className="pl-10 pr-2 py-1.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={dropdownLoading}
              >
                <option value="">Select Employee</option>
                {dropdownLoading ? (
                  <option value="" disabled>Loading employees...</option>
                ) : employees.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.employeeName} ({emp.employeeEmail})
                    {emp.isOnline && (
                      <> ● Online</>
                    )}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">
        {activeTab === 'map' ? (
          <>
            {/* Selected Employee Info Card */}
            {selectedEmployee && selectedEmployeeData && (
              <div className="p-4 mb-4 bg-white rounded-lg shadow-md border-l-4 border-blue-500 max-w-md">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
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
                    <h3 className="font-semibold text-gray-900 text-sm">{selectedEmployeeData.employeeName}</h3>
                    <p className="text-xs text-gray-500 truncate">
                      ID: {selectedEmployeeData.employeeId} | {selectedEmployeeData.department || 'No department'}
                    </p>
                    {selectedEmployeeData.role && (
                      <p className="text-xs text-gray-400">{selectedEmployeeData.role}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-center">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      selectedEmployeeData.isOnline ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {selectedEmployeeData.isOnline ? 'Online' : selectedEmployeeData.isStale ? 'Stale' : 'Offline'}
                    </span>
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Status</span>
                    <span className="text-gray-900">{selectedEmployeeData.trackingStatus || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Latitude</span>
                    <span className="font-mono text-gray-900">{selectedEmployeeData.latitude?.toFixed(6) || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Longitude</span>
                    <span className="font-mono text-gray-900">{selectedEmployeeData.longitude?.toFixed(6) || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Accuracy</span>
                    <span className="text-gray-900">±{Math.round(selectedEmployeeData.accuracy || 0)}m</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Last Update</span>
                    <span className="text-gray-900">{selectedEmployeeData.timestamp ? formatTime(selectedEmployeeData.timestamp) : 'Never'}</span>
                  </div>
                </div>
                {!selectedEmployeeData.isOnline && !selectedEmployeeData.isStale && (
                  <div className="mt-2 p-2 rounded bg-amber-50 border border-amber-200">
                    <p className="text-xs text-amber-700">
                      <CheckCircle2 size={12} className="mr-1" /> Location data not available for this employee.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Employee List Sidebar */}
            <div className="w-80 bg-white border-r flex flex-col">
              {/* Employee Search Section */}
              <div className="p-4 border-b">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type="text"
                    placeholder="Search employees..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Employee List */}
              <div className="flex-1 overflow-y-auto">
                {dropdownLoading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                    <p className="ml-2 text-sm text-gray-600">Loading employees</p>
                  </div>
                ) : filteredEmployees.length > 0 ? (
                  filteredEmployees.map((employee) => (
                    <div
                      key={employee.employeeId}
                      onClick={() => handleEmployeeSelect(employee.employeeId)}
                      className={`p-3 border-b cursor-pointer transition ${selectedEmployee === employee.employeeId ? 'bg-blue-50 border-l-4 border-l-blue-500' : 'hover:bg-gray-50'}`}
                    >
                      <div className="flex items-center gap-3">
                        {/* Avatar */}
                        <div className="relative">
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
                          <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                            employee.isOnline ? 'bg-green-500' : employee.isStale ? 'bg-amber-500' : 'bg-gray-400'
                          }`}></span>
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-gray-900 truncate">{employee.employeeName}</h4>
                          <p className="text-sm text-gray-500 truncate">{employee.employeeEmail}</p>
                          <p className="text-xs text-gray-400 mt-1">
                            {employee.isOnline ? (
                              <span className="text-green-600">Active now</span>
                            ) : employee.isStale ? (
                              <span className="text-amber-600">Stale - {formatTime(employee.timestamp)}</span>
                            ) : (
                              <span>Last seen: {formatTime(employee.timestamp)}</span>
                            )}
                          </p>
                        </div>

                        {/* Online/Offline Status */}
                        <div className="mt-2 flex items-center justify-between">
                          {employee.isOnline ? (
                            <span className="text-xs text-gray-500">
                              Accuracy: ±{Math.round(employee.accuracy || 0)}m
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">
                              {employee.isStale ? 'Stale location' : 'Location not available'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-32 text-gray-500">
                    <Users size={32} className="mb-2" />
                    <p className="text-sm">No employees found</p>
                    {filteredEmployees.length === 0 && employees.length > 0 && (
                      <p className="text-xs mt-1">Try adjusting your search or filters.</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Map */}
            <div className="flex-1">
              <EmployeeMap
                selectedEmployeeId={selectedEmployee || undefined}
                onEmployeeSelect={handleEmployeeSelect}
                showRoutes={true}
                showGeoFences={true}
              />
            </div>
          </>
        ) : (
          <div className="flex-1 p-6 overflow-y-auto">
            <GeoFenceManager />
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminTracking;

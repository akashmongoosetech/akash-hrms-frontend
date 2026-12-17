import React, { useEffect, useState } from "react";
import {
  Activity,
  Clock,
  Coffee,
  LogIn,
  LogOut,
  Moon,
  PanelTop,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useLayout } from "./Layout";
import SidebarIcon from "./SidebarIcon";
import API from "../../utils/api";
import {
  dashboardPreferenceItems,
  settingsIcon,
  settingsTone,
  type DashboardPreferenceKey,
  type SidebarTone,
} from "@/config/sidebarConfig";
import { cn } from "@/lib/utils";

interface SettingsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

interface BreakRecord {
  _id: string;
  employee: {
    _id: string;
    firstName: string;
    lastName: string;
    photo?: string;
  };
  action: "Break In" | "Break Out";
  reason?: string;
  timestamp: string;
  date: string;
  addedBy?: {
    _id: string;
    role: string;
    firstName: string;
    lastName: string;
  };
}

interface PunchRecord {
  _id: string;
  employee: {
    _id: string;
    firstName: string;
    lastName: string;
    photo?: string;
  };
  action: "Punch In" | "Punch Out";
  timestamp: string;
  date: string;
  addedBy?: {
    _id: string;
    role: string;
    firstName: string;
    lastName: string;
  };
}

interface ActivityItem {
  _id: string;
  type: "break" | "punch";
  action: string;
  reason?: string;
  timestamp: string;
}

interface SettingSwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
}

const SettingSwitch: React.FC<SettingSwitchProps> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={cn(
      "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950",
      checked
        ? "border-indigo-500 bg-indigo-500"
        : "border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700",
    )}
  >
    <span
      aria-hidden="true"
      className={cn(
        "inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
        checked ? "translate-x-[22px]" : "translate-x-[3px]",
      )}
    />
  </button>
);

const SettingsSidebar: React.FC<SettingsSidebarProps> = ({ isOpen, onClose }) => {
  const { dashboardPreferences, updateDashboardPreferences } = useLayout();
  const [activeTab, setActiveTab] = useState<"setting" | "activities">("setting");
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [nightMode, setNightMode] = useState(false);
  const [headerDark, setHeaderDark] = useState(false);
  const role = localStorage.getItem("role");

  const handlePreferenceChange = (item: DashboardPreferenceKey) => {
    updateDashboardPreferences({
      ...dashboardPreferences,
      [item]: !dashboardPreferences[item],
    });
  };

  // Restore saved display preferences.
  useEffect(() => {
    const savedDark = localStorage.getItem("hrms-theme") === "dark";
    const savedHeaderDark = localStorage.getItem("hrms-header-dark") === "true";
    setNightMode(savedDark);
    setHeaderDark(savedHeaderDark);
    document.documentElement.classList.toggle("dark", savedDark);
  }, []);

  // Close on Escape and lock page scroll while the panel is open.
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (activeTab === "activities" && role === "Employee") {
      fetchTodayActivities();
    }
  }, [activeTab, role]);

  const fetchTodayActivities = async () => {
    setLoadingActivities(true);
    try {
      const currentUserId = localStorage.getItem("userId");
      const today = new Date().toISOString().split("T")[0];

      // Fetch breaks
      const breakParams = new URLSearchParams({
        employeeId: currentUserId || "",
        fromDate: today,
        toDate: today,
      });
      const breaksResponse = await API.get(`/breaks?${breakParams.toString()}`);

      // Fetch punches
      const punchParams = new URLSearchParams({
        employeeId: currentUserId || "",
        fromDate: today,
        toDate: today,
      });
      const punchesResponse = await API.get(`/punches?${punchParams.toString()}`);

      // Transform punch data to match expected format
      const transformedPunches = punchesResponse.data.punchTimes
        .map((punch: any) => {
          const punchInActivity = {
            _id: punch._id + "_in",
            type: "punch" as const,
            action: "Punch In",
            timestamp: punch.punchInTime,
          };

          const items = [punchInActivity];

          if (punch.punchOutTime) {
            items.push({
              _id: punch._id + "_out",
              type: "punch" as const,
              action: "Punch Out",
              timestamp: punch.punchOutTime,
            });
          }

          return items;
        })
        .flat();

      // Combine and sort activities
      const breakActivities: ActivityItem[] = breaksResponse.data.map((breakItem: BreakRecord) => ({
        _id: breakItem._id,
        type: "break" as const,
        action: breakItem.action,
        reason: breakItem.reason,
        timestamp: breakItem.timestamp,
      }));

      const punchActivities: ActivityItem[] = transformedPunches;

      const allActivities = [...breakActivities, ...punchActivities].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );

      setActivities(allActivities);
    } catch (error) {
      console.error("Error fetching activities:", error);
    } finally {
      setLoadingActivities(false);
    }
  };

  const handleNightModeToggle = () => {
    const next = !nightMode;
    setNightMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("hrms-theme", next ? "dark" : "light");
  };

  const handleHeaderDarkToggle = () => {
    const next = !headerDark;
    setHeaderDark(next);
    localStorage.setItem("hrms-header-dark", next ? "true" : "false");
    window.dispatchEvent(new CustomEvent("hrms:header-dark", { detail: next }));
  };

  const visiblePreferences = dashboardPreferenceItems.filter(
    (item) => item.key !== "activities" || role === "Employee",
  );

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className={cn(
          "fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] transition-opacity duration-300",
          isOpen ? "visible opacity-100" : "invisible opacity-0",
        )}
        onClick={onClose}
      />

      {/* Right slide-out panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        aria-hidden={!isOpen}
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full max-w-[22rem] flex-col overflow-hidden border-l border-slate-200/80 bg-white shadow-2xl transition-[transform,visibility] duration-300 ease-out dark:border-slate-800 dark:bg-slate-950 sm:w-[22rem]",
          isOpen ? "visible translate-x-0" : "invisible translate-x-full",
        )}
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-200/80 bg-gradient-to-r from-indigo-50 via-white to-white px-5 py-4 dark:border-slate-800 dark:from-indigo-500/10 dark:via-slate-950 dark:to-slate-950">
          <SidebarIcon icon={settingsIcon} tone={settingsTone} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
              Workspace
            </p>
            <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-50">
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex gap-1.5 border-b border-slate-200/80 px-5 pt-3 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            id="settings-tab-setting"
            aria-selected={activeTab === "setting"}
            aria-controls="settings-panel-setting"
            onClick={() => setActiveTab("setting")}
            className={cn(
              "relative flex flex-1 items-center justify-center gap-2 rounded-t-xl px-3 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
              activeTab === "setting"
                ? "text-blue-700 after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-blue-500 dark:text-blue-200"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200",
            )}
          >
            <SidebarIcon icon={SlidersHorizontal} tone="blue" size="sm" />
            Setting
          </button>
          {role === "Employee" && (
            <button
              type="button"
              role="tab"
              id="settings-tab-activities"
              aria-selected={activeTab === "activities"}
              aria-controls="settings-panel-activities"
              onClick={() => setActiveTab("activities")}
              className={cn(
                "relative flex flex-1 items-center justify-center gap-2 rounded-t-xl px-3 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
                activeTab === "activities"
                  ? "text-emerald-700 after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-emerald-500 dark:text-emerald-200"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200",
              )}
            >
              <SidebarIcon icon={Activity} tone="emerald" size="sm" />
              Activities
            </button>
          )}
        </div>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {activeTab === "setting" && (
            <div
              role="tabpanel"
              id="settings-panel-setting"
              aria-labelledby="settings-tab-setting"
              className="space-y-6"
            >
              <section>
                <div className="mb-3">
                  <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                    Dashboard Items
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Choose which cards appear on your dashboard.
                  </p>
                </div>

                <div className="space-y-2">
                  {visiblePreferences.map((item) => (
                    <div
                      key={item.key}
                      className="group/pref flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SidebarIcon icon={item.icon} tone={item.tone} />
                        <span className="truncate text-[13px] font-medium text-slate-700 dark:text-slate-200">
                          {item.label}
                        </span>
                      </div>
                      <SettingSwitch
                        checked={dashboardPreferences[item.key]}
                        onChange={() => handlePreferenceChange(item.key)}
                        label={`Show ${item.label} on dashboard`}
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-3">
                  <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                    General Settings
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Appearance options for your workspace.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SidebarIcon icon={Moon} tone="indigo" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-slate-700 dark:text-slate-200">
                          Night Mode
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          Use the dark colour theme
                        </p>
                      </div>
                    </div>
                    <SettingSwitch
                      checked={nightMode}
                      onChange={handleNightModeToggle}
                      label="Night Mode"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SidebarIcon icon={PanelTop} tone="slate" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-slate-700 dark:text-slate-200">
                          Header dark
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          Use a dark top bar
                        </p>
                      </div>
                    </div>
                    <SettingSwitch
                      checked={headerDark}
                      onChange={handleHeaderDarkToggle}
                      label="Header dark"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === "activities" && role === "Employee" && (
            <div
              role="tabpanel"
              id="settings-panel-activities"
              aria-labelledby="settings-tab-activities"
              className="space-y-4"
            >
              <div className="flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 dark:border-indigo-500/20 dark:bg-indigo-500/10">
                <SidebarIcon icon={Activity} tone="rose" size="sm" />
                <div className="min-w-0">
                  <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                    Today's Activities
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Your punches and breaks for today.
                  </p>
                </div>
              </div>

              {loadingActivities ? (
                <div className="flex justify-center py-8">
                  <div
                    role="status"
                    aria-label="Loading activities"
                    className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent"
                  />
                </div>
              ) : activities.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
                  <SidebarIcon icon={Clock} tone="slate" />
                  <p className="mt-3 text-[13px] font-medium text-slate-700 dark:text-slate-200">
                    No activities today
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Your punch and break events will appear here.
                  </p>
                </div>
              ) : (
                <ol className="space-y-2.5">
                  {activities.map((activity) => {
                    const isBreak = activity.type === "break";
                    const isEntry =
                      (isBreak && activity.action === "Break In") ||
                      (!isBreak && activity.action === "Punch In");
                    const Icon = isBreak ? (isEntry ? Coffee : Clock) : isEntry ? LogIn : LogOut;
                    const tone: SidebarTone = isBreak
                      ? isEntry
                        ? "amber"
                        : "rose"
                      : isEntry
                        ? "emerald"
                        : "rose";

                    return (
                      <li
                        key={activity._id}
                        className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300 hover:bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700 dark:hover:bg-slate-800/60"
                      >
                        <SidebarIcon icon={Icon} tone={tone} />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                            {activity.action}
                          </p>
                          {activity.reason && (
                            <p className="mt-0.5 break-words text-xs text-slate-600 dark:text-slate-300">
                              Reason: {activity.reason}
                            </p>
                          )}
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {new Date(activity.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default SettingsSidebar;

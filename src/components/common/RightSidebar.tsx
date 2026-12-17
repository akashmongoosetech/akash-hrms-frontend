import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Calendar, ChevronDown, LayoutDashboard, Menu } from "lucide-react";
import SettingsSidebar from "./SettingsSidebar";
import SidebarIcon from "./SidebarIcon";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "../ui/sidebar";
import {
  settingsIcon,
  settingsTone,
  sidebarSections,
  sidebarTones,
  type SidebarTone,
} from "@/config/sidebarConfig";
import { cn } from "@/lib/utils";

const menuButtonBase =
  "group/menu-button relative !h-10 !gap-2.5 !rounded-xl !px-2 text-[13px] font-medium ring-1 ring-inset ring-transparent transition-all duration-200 focus-visible:ring-2 focus-visible:ring-indigo-500/50 dark:text-slate-300 group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:!size-11 group-data-[collapsible=icon]:!justify-center group-data-[collapsible=icon]:!p-0";

const tooltipStyle =
  "rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg dark:border-slate-600";

export default function RightSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state, isMobile, setOpenMobile } = useSidebar();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("sidebarSections");
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });
  const role = localStorage.getItem("role") || "Employee";
  const isIconCollapsed = !isMobile && state === "collapsed";

  const closeMobile = () => setOpenMobile(false);

  // -------------------------
  // ROLE-BASED FILTER
  // -------------------------
  const filteredSections = sidebarSections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.roles || item.roles.some((r) => r.toLowerCase() === role.toLowerCase()),
      ),
    }))
    .filter((section) => section.items.length > 0);

  const isSectionOpen = (title: string) => openSections[title] ?? true;

  const toggleSection = (title: string) => {
    setOpenSections((prev) => {
      const next = { ...prev, [title]: !(prev[title] ?? true) };
      try {
        localStorage.setItem("sidebarSections", JSON.stringify(next));
      } catch {
        // Storage can be unavailable (private mode); the UI still works.
      }
      return next;
    });
  };

  // Always reveal the section that owns the current page (handles direct links
  // and navigation from elsewhere while a section is collapsed).
  useEffect(() => {
    const activeSection = sidebarSections.find((section) =>
      section.items.some((item) => item.path === location.pathname),
    );
    if (!activeSection) return;
    setOpenSections((prev) =>
      prev[activeSection.title] === false ? { ...prev, [activeSection.title]: true } : prev,
    );
  }, [location.pathname]);

  const handleNavigate = (path: string) => {
    navigate(path);
    if (isMobile) closeMobile();
  };

  const openSettings = () => {
    setIsSettingsOpen(true);
    if (isMobile) closeMobile();
  };

  const mobileItems: Array<{
    label: string;
    icon: typeof LayoutDashboard;
    tone: SidebarTone;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      label: "Menu",
      icon: Menu,
      tone: "indigo",
      active: false,
      onClick: () => setOpenMobile(true),
    },
    {
      label: "Dashboard",
      icon: LayoutDashboard,
      tone: "violet",
      active: location.pathname === "/dashboard",
      onClick: () => navigate("/dashboard"),
    },
    {
      label: "Events",
      icon: Calendar,
      tone: "blue",
      active: location.pathname === "/events",
      onClick: () => navigate("/events"),
    },
    {
      label: "Settings",
      icon: settingsIcon,
      tone: settingsTone,
      active: isSettingsOpen,
      onClick: openSettings,
    },
  ];

  return (
    <>
      <Sidebar collapsible="icon" className="border-r border-sidebar-border">
        <SidebarHeader className="border-b border-slate-200/80 !px-4 !py-4 dark:border-slate-800 group-data-[collapsible=icon]:!px-2">
          <div className="flex h-10 items-center overflow-hidden rounded-xl bg-gradient-to-r from-indigo-50/80 via-white to-white px-1 dark:from-indigo-500/10 dark:via-transparent dark:to-transparent group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:bg-none group-data-[collapsible=icon]:px-0">
            <img
              src="/logo/logo.png"
              alt="SoSapient HRMS"
              className="h-9 w-auto max-w-[170px] object-contain transition-all group-data-[collapsible=icon]:h-7 group-data-[collapsible=icon]:w-7 group-data-[collapsible=icon]:max-w-[28px] group-data-[collapsible=icon]:object-cover group-data-[collapsible=icon]:object-left"
            />
          </div>
        </SidebarHeader>

        <SidebarContent className="!gap-0 !px-2 !py-3">
          {filteredSections.map((section, index) => {
            const open = isSectionOpen(section.title);
            const showItems = isIconCollapsed || open;
            const sectionId = `sidebar-section-${section.title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")}`;

            return (
              <div key={section.title} className="contents">
                {index > 0 && (
                  <div
                    aria-hidden="true"
                    className="mx-2 my-1.5 h-px shrink-0 bg-slate-200/70 dark:bg-slate-800 group-data-[collapsible=icon]:mx-1"
                  />
                )}

                <SidebarGroup className="min-w-0 p-0 py-0.5">
                  <SidebarGroupLabel
                    asChild
                    className="!h-8 !px-1.5 !py-0 !text-[11px] !font-semibold !uppercase !tracking-[0.12em] !text-slate-500"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSection(section.title)}
                      aria-expanded={open}
                      aria-controls={sectionId}
                      className="group/section flex h-8 w-full items-center justify-between gap-2 rounded-lg text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <SidebarIcon icon={section.icon} tone={section.tone} size="sm" />
                        <span className="truncate">{section.title}</span>
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={cn(
                          "h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 dark:text-slate-500",
                          open ? "rotate-0" : "-rotate-90",
                        )}
                      />
                    </button>
                  </SidebarGroupLabel>

                  {showItems && (
                    <SidebarMenu id={sectionId} className="mt-1 gap-1">
                      {section.items.map((item) => {
                        const active = location.pathname === item.path;
                        const tone = sidebarTones[item.tone];

                        return (
                          <SidebarMenuItem key={item.id}>
                            <SidebarMenuButton
                              isActive={active}
                              tooltip={{
                                children: item.name,
                                side: "right",
                                sideOffset: 10,
                                className: tooltipStyle,
                              }}
                              onClick={() => handleNavigate(item.path)}
                              aria-current={active ? "page" : undefined}
                              className={cn(menuButtonBase, tone.hover, tone.active)}
                            >
                              <SidebarIcon
                                icon={item.icon}
                                tone={item.tone}
                                active={active}
                              />
                              <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:hidden">
                                {item.name}
                              </span>
                              {active && (
                                <i
                                  aria-hidden="true"
                                  className={cn(
                                    "h-5 w-1 shrink-0 rounded-full group-data-[collapsible=icon]:hidden",
                                    tone.indicator,
                                  )}
                                />
                              )}
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  )}
                </SidebarGroup>
              </div>
            );
          })}
        </SidebarContent>

        <SidebarFooter className="border-t border-slate-200/80 p-2 dark:border-slate-800">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                isActive={isSettingsOpen}
                tooltip={{
                  children: "Settings",
                  side: "right",
                  sideOffset: 10,
                  className: tooltipStyle,
                }}
                onClick={openSettings}
                className={cn(
                  menuButtonBase,
                  sidebarTones[settingsTone].hover,
                  sidebarTones[settingsTone].active,
                )}
              >
                <SidebarIcon
                  icon={settingsIcon}
                  tone={settingsTone}
                  active={isSettingsOpen}
                />
                <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]:hidden">
                  Settings
                </span>
                {isSettingsOpen && (
                  <i
                    aria-hidden="true"
                    className="h-5 w-1 shrink-0 rounded-full bg-slate-500 group-data-[collapsible=icon]:hidden"
                  />
                )}
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_24px_-18px_rgba(15,23,42,0.35)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {mobileItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50",
                item.active
                  ? "bg-slate-900/[0.04] text-slate-900 dark:bg-white/10 dark:text-white"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200",
              )}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0.5 h-0.5 w-6 rounded-full",
                    sidebarTones[item.tone].indicator,
                  )}
                />
              )}
              <SidebarIcon
                icon={item.icon}
                tone={item.tone}
                size="sm"
                active={item.active}
              />
              <span className="leading-none">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <SettingsSidebar
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onNavigate={(path) => {
          navigate(path);
          setIsSettingsOpen(false);
        }}
      />
    </>
  );
}

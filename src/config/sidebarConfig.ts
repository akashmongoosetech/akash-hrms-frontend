import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BadgeCheck,
  BadgeIndianRupee,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CalendarX2,
  ClipboardList,
  Clock,
  Clock3,
  FolderKanban,
  GraduationCap,
  Handshake,
  HelpCircle,
  History,
  Images,
  LayoutDashboard,
  Lightbulb,
  Link,
  ListTodo,
  MapPin,
  MessageSquareMore,
  Rss,
  Settings,
  Ticket,
  UserCog,
  UserPlus,
  Users,
  UsersRound,
  Video,
  Wallet,
} from "lucide-react";

/**
 * One place for every sidebar icon colour.
 *
 * Class strings are written out in full (no runtime concatenation) so Tailwind
 * keeps them in the build. Each tone supplies:
 * - icon:      pastel icon container (light + dark)
 * - hover:     menu item hover state
 * - active:    menu item active state
 * - indicator: small colour bar shown beside the active item
 */
export const sidebarTones = {
  violet: {
    icon: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
    hover:
      "hover:!bg-violet-50/80 hover:!text-violet-700 dark:hover:!bg-violet-500/10 dark:hover:!text-violet-200",
    active:
      "data-[active=true]:!bg-violet-50 data-[active=true]:!text-violet-700 data-[active=true]:hover:!bg-violet-100/80 dark:data-[active=true]:!bg-violet-500/15 dark:data-[active=true]:!text-violet-100 dark:data-[active=true]:hover:!bg-violet-500/20",
    indicator: "bg-violet-500",
  },
  indigo: {
    icon: "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
    hover:
      "hover:!bg-indigo-50/80 hover:!text-indigo-700 dark:hover:!bg-indigo-500/10 dark:hover:!text-indigo-200",
    active:
      "data-[active=true]:!bg-indigo-50 data-[active=true]:!text-indigo-700 data-[active=true]:hover:!bg-indigo-100/80 dark:data-[active=true]:!bg-indigo-500/15 dark:data-[active=true]:!text-indigo-100 dark:data-[active=true]:hover:!bg-indigo-500/20",
    indicator: "bg-indigo-500",
  },
  blue: {
    icon: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
    hover:
      "hover:!bg-blue-50/80 hover:!text-blue-700 dark:hover:!bg-blue-500/10 dark:hover:!text-blue-200",
    active:
      "data-[active=true]:!bg-blue-50 data-[active=true]:!text-blue-700 data-[active=true]:hover:!bg-blue-100/80 dark:data-[active=true]:!bg-blue-500/15 dark:data-[active=true]:!text-blue-100 dark:data-[active=true]:hover:!bg-blue-500/20",
    indicator: "bg-blue-500",
  },
  sky: {
    icon: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
    hover:
      "hover:!bg-sky-50/80 hover:!text-sky-700 dark:hover:!bg-sky-500/10 dark:hover:!text-sky-200",
    active:
      "data-[active=true]:!bg-sky-50 data-[active=true]:!text-sky-700 data-[active=true]:hover:!bg-sky-100/80 dark:data-[active=true]:!bg-sky-500/15 dark:data-[active=true]:!text-sky-100 dark:data-[active=true]:hover:!bg-sky-500/20",
    indicator: "bg-sky-500",
  },
  cyan: {
    icon: "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300",
    hover:
      "hover:!bg-cyan-50/80 hover:!text-cyan-700 dark:hover:!bg-cyan-500/10 dark:hover:!text-cyan-200",
    active:
      "data-[active=true]:!bg-cyan-50 data-[active=true]:!text-cyan-700 data-[active=true]:hover:!bg-cyan-100/80 dark:data-[active=true]:!bg-cyan-500/15 dark:data-[active=true]:!text-cyan-100 dark:data-[active=true]:hover:!bg-cyan-500/20",
    indicator: "bg-cyan-500",
  },
  teal: {
    icon: "bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300",
    hover:
      "hover:!bg-teal-50/80 hover:!text-teal-700 dark:hover:!bg-teal-500/10 dark:hover:!text-teal-200",
    active:
      "data-[active=true]:!bg-teal-50 data-[active=true]:!text-teal-700 data-[active=true]:hover:!bg-teal-100/80 dark:data-[active=true]:!bg-teal-500/15 dark:data-[active=true]:!text-teal-100 dark:data-[active=true]:hover:!bg-teal-500/20",
    indicator: "bg-teal-500",
  },
  emerald: {
    icon: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    hover:
      "hover:!bg-emerald-50/80 hover:!text-emerald-700 dark:hover:!bg-emerald-500/10 dark:hover:!text-emerald-200",
    active:
      "data-[active=true]:!bg-emerald-50 data-[active=true]:!text-emerald-700 data-[active=true]:hover:!bg-emerald-100/80 dark:data-[active=true]:!bg-emerald-500/15 dark:data-[active=true]:!text-emerald-100 dark:data-[active=true]:hover:!bg-emerald-500/20",
    indicator: "bg-emerald-500",
  },
  green: {
    icon: "bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-300",
    hover:
      "hover:!bg-green-50/80 hover:!text-green-700 dark:hover:!bg-green-500/10 dark:hover:!text-green-200",
    active:
      "data-[active=true]:!bg-green-50 data-[active=true]:!text-green-700 data-[active=true]:hover:!bg-green-100/80 dark:data-[active=true]:!bg-green-500/15 dark:data-[active=true]:!text-green-100 dark:data-[active=true]:hover:!bg-green-500/20",
    indicator: "bg-green-500",
  },
  amber: {
    icon: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    hover:
      "hover:!bg-amber-50/80 hover:!text-amber-700 dark:hover:!bg-amber-500/10 dark:hover:!text-amber-200",
    active:
      "data-[active=true]:!bg-amber-50 data-[active=true]:!text-amber-700 data-[active=true]:hover:!bg-amber-100/80 dark:data-[active=true]:!bg-amber-500/15 dark:data-[active=true]:!text-amber-100 dark:data-[active=true]:hover:!bg-amber-500/20",
    indicator: "bg-amber-500",
  },
  orange: {
    icon: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
    hover:
      "hover:!bg-orange-50/80 hover:!text-orange-700 dark:hover:!bg-orange-500/10 dark:hover:!text-orange-200",
    active:
      "data-[active=true]:!bg-orange-50 data-[active=true]:!text-orange-700 data-[active=true]:hover:!bg-orange-100/80 dark:data-[active=true]:!bg-orange-500/15 dark:data-[active=true]:!text-orange-100 dark:data-[active=true]:hover:!bg-orange-500/20",
    indicator: "bg-orange-500",
  },
  rose: {
    icon: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
    hover:
      "hover:!bg-rose-50/80 hover:!text-rose-700 dark:hover:!bg-rose-500/10 dark:hover:!text-rose-200",
    active:
      "data-[active=true]:!bg-rose-50 data-[active=true]:!text-rose-700 data-[active=true]:hover:!bg-rose-100/80 dark:data-[active=true]:!bg-rose-500/15 dark:data-[active=true]:!text-rose-100 dark:data-[active=true]:hover:!bg-rose-500/20",
    indicator: "bg-rose-500",
  },
  pink: {
    icon: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300",
    hover:
      "hover:!bg-pink-50/80 hover:!text-pink-700 dark:hover:!bg-pink-500/10 dark:hover:!text-pink-200",
    active:
      "data-[active=true]:!bg-pink-50 data-[active=true]:!text-pink-700 data-[active=true]:hover:!bg-pink-100/80 dark:data-[active=true]:!bg-pink-500/15 dark:data-[active=true]:!text-pink-100 dark:data-[active=true]:hover:!bg-pink-500/20",
    indicator: "bg-pink-500",
  },
  slate: {
    icon: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
    hover:
      "hover:!bg-slate-100 hover:!text-slate-800 dark:hover:!bg-slate-500/10 dark:hover:!text-slate-100",
    active:
      "data-[active=true]:!bg-slate-100 data-[active=true]:!text-slate-800 data-[active=true]:hover:!bg-slate-200/80 dark:data-[active=true]:!bg-slate-500/15 dark:data-[active=true]:!text-slate-100 dark:data-[active=true]:hover:!bg-slate-500/20",
    indicator: "bg-slate-500",
  },
} as const;

export type SidebarTone = keyof typeof sidebarTones;

export interface SidebarNavItem {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: SidebarTone;
  path: string;
  roles?: string[];
}

export interface SidebarNavSection {
  title: string;
  icon: LucideIcon;
  tone: SidebarTone;
  items: SidebarNavItem[];
}

export const sidebarSections: SidebarNavSection[] = [
  {
    title: "Dashboard",
    icon: LayoutDashboard,
    tone: "violet",
    items: [
      { id: "overview", name: "Dashboard", icon: LayoutDashboard, tone: "violet", path: "/dashboard" },
    ],
  },
  {
    title: "Office",
    icon: Building2,
    tone: "blue",
    items: [
      {
        id: "user",
        name: "User",
        icon: UserCog,
        tone: "indigo",
        path: "/users",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "department",
        name: "Department",
        icon: Building2,
        tone: "sky",
        path: "/department",
        roles: ["Admin", "SuperAdmin"],
      },
      { id: "holidays", name: "Holidays", icon: CalendarDays, tone: "amber", path: "/holidays" },
      {
        id: "payroll",
        name: "Payroll",
        icon: Wallet,
        tone: "emerald",
        path: "/payroll",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "recruitment",
        name: "Recruitment",
        icon: UserPlus,
        tone: "orange",
        path: "/recruitment",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "shifts",
        name: "Shifts",
        icon: Clock3,
        tone: "cyan",
        path: "/shifts",
        roles: ["Admin", "SuperAdmin", "HR"],
      },
      {
        id: "team",
        name: "Team",
        icon: UsersRound,
        tone: "teal",
        path: "/team",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "accounts",
        name: "Account",
        icon: BadgeIndianRupee,
        tone: "amber",
        path: "/accounts",
        roles: ["Admin", "SuperAdmin"],
      },
    ],
  },
  {
    title: "Employees",
    icon: Users,
    tone: "indigo",
    items: [
      {
        id: "employees",
        name: "Employees",
        icon: Users,
        tone: "indigo",
        path: "/employees",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "statistics",
        name: "Statistics",
        icon: BarChart3,
        tone: "teal",
        path: "/statistics",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "employee-tracking",
        name: "Employee Tracking",
        icon: MapPin,
        tone: "rose",
        path: "/employee-tracking",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "activities",
        name: "Activities",
        icon: Activity,
        tone: "rose",
        path: "/activities",
        roles: ["Employee", "Admin", "SuperAdmin"],
      },
      { id: "events", name: "Events", icon: CalendarCheck, tone: "blue", path: "/events" },
      { id: "reports", name: "Reports", icon: BarChart3, tone: "teal", path: "/reports" },
      {
        id: "gallery",
        name: "Gallery",
        icon: Images,
        tone: "pink",
        path: "/gallery",
        roles: ["Admin", "SuperAdmin"],
      },
      { id: "attendance", name: "Attendance", icon: Clock, tone: "emerald", path: "/attendance" },
      {
        id: "attendance-regularization",
        name: "Regularization",
        icon: CalendarX2,
        tone: "amber",
        path: "/attendance-regularization",
      },
      {
        id: "leave",
        name: "Leave Management",
        icon: CalendarRange,
        tone: "rose",
        path: "/leave",
      },
      {
        id: "performance",
        name: "Performance",
        icon: BarChart3,
        tone: "pink",
        path: "/performance",
        roles: ["Admin", "SuperAdmin"],
      },
    ],
  },
  {
    title: "Projects",
    icon: Briefcase,
    tone: "cyan",
    items: [
      {
        id: "client",
        name: "Client",
        icon: Handshake,
        tone: "cyan",
        path: "/client",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "project",
        name: "Project",
        icon: FolderKanban,
        tone: "indigo",
        path: "/project",
        roles: ["Admin", "SuperAdmin"],
      },
      { id: "ticket", name: "Ticket", icon: Ticket, tone: "orange", path: "/tickets" },
      {
        id: "todo",
        name: "Todo",
        icon: ListTodo,
        tone: "green",
        path: "/todo",
        roles: ["Employee", "Admin", "SuperAdmin"],
      },
      {
        id: "link",
        name: "Link",
        icon: Link,
        tone: "slate",
        path: "/link",
        roles: ["Admin", "SuperAdmin"],
      },
    ],
  },
  {
    title: "Learning",
    icon: GraduationCap,
    tone: "amber",
    items: [
      {
        id: "learn",
        name: "Learning",
        icon: GraduationCap,
        tone: "violet",
        path: "/learn",
        roles: ["Admin", "SuperAdmin", "Employee"],
      },
      {
        id: "learning",
        name: "Admin Panel",
        icon: Lightbulb,
        tone: "amber",
        path: "/learning",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "certificate-verification",
        name: "Verification",
        icon: BadgeCheck,
        tone: "emerald",
        path: "/certificate-verification",
        roles: ["Admin", "SuperAdmin"],
      },
      {
        id: "quiz",
        name: "My Quiz",
        icon: HelpCircle,
        tone: "rose",
        path: "/quiz",
        roles: ["Employee"],
      },
      {
        id: "quiz-admin",
        name: "Quiz Admin",
        icon: ClipboardList,
        tone: "orange",
        path: "/quiz-admin",
        roles: ["Admin", "SuperAdmin"],
      },
    ],
  },
  {
    title: "More",
    icon: MessageSquareMore,
    tone: "cyan",
    items: [
      {
        id: "chat",
        name: "Chat",
        icon: MessageSquareMore,
        tone: "cyan",
        path: "/chat",
        roles: ["Admin", "SuperAdmin", "Employee"],
      },
      {
        id: "blog",
        name: "Blog",
        icon: Rss,
        tone: "orange",
        path: "/blog",
        roles: ["Admin", "SuperAdmin", "Employee"],
      },
      {
        id: "add-blog",
        name: "Add Blog",
        icon: Rss,
        tone: "amber",
        path: "/blog-admin",
        roles: ["Admin", "SuperAdmin"],
      },
    ],
  },
  {
    title: "Meetings",
    icon: Video,
    tone: "rose",
    items: [
      {
        id: "meetings-dashboard",
        name: "Meetings",
        icon: Video,
        tone: "blue",
        path: "/meetings",
        roles: ["Admin", "SuperAdmin", "Employee", "HR", "Manager"],
      },
      {
        id: "meetings-history",
        name: "Meeting History",
        icon: History,
        tone: "slate",
        path: "/meetings/history",
        roles: ["Admin", "SuperAdmin", "Employee", "HR", "Manager"],
      },
    ],
  },
];

export const settingsIcon = Settings;
export const settingsTone: SidebarTone = "slate";

export type DashboardPreferenceKey =
  | "projects"
  | "teams"
  | "todos"
  | "tickets"
  | "leaves"
  | "activities"
  | "performance";

export const dashboardPreferenceItems: Array<{
  key: DashboardPreferenceKey;
  label: string;
  icon: LucideIcon;
  tone: SidebarTone;
}> = [
  { key: "projects", label: "Projects", icon: FolderKanban, tone: "indigo" },
  { key: "teams", label: "Teams", icon: UsersRound, tone: "teal" },
  { key: "todos", label: "Todos", icon: ListTodo, tone: "green" },
  { key: "tickets", label: "Tickets", icon: Ticket, tone: "orange" },
  { key: "leaves", label: "Leaves", icon: CalendarRange, tone: "rose" },
  { key: "activities", label: "Activities", icon: Activity, tone: "violet" },
  { key: "performance", label: "Performance", icon: BarChart3, tone: "pink" },
];

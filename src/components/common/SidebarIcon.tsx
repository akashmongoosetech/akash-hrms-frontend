import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { sidebarTones, type SidebarTone } from "@/config/sidebarConfig";

interface SidebarIconProps {
  icon: LucideIcon;
  tone: SidebarTone;
  size?: "sm" | "md";
  active?: boolean;
  className?: string;
}

const sizeStyles: Record<NonNullable<SidebarIconProps["size"]>, string> = {
  sm: "h-7 w-7 rounded-lg [&>svg]:h-[15px] [&>svg]:w-[15px]",
  md: "h-9 w-9 rounded-[10px] [&>svg]:h-[18px] [&>svg]:w-[18px]",
};

/**
 * Shared icon container for the main navigation and the settings panel.
 * The colour comes from the central tone map, so every item stays consistent.
 */
export default function SidebarIcon({
  icon: Icon,
  tone,
  size = "md",
  active = false,
  className,
}: SidebarIconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center ring-1 ring-inset ring-black/[0.04] transition-all duration-200",
        "group-hover/menu-button:scale-105 group-hover/section:scale-105 group-hover/pref:scale-105",
        sizeStyles[size],
        sidebarTones[tone].icon,
        active && "shadow-sm ring-black/[0.08] dark:ring-white/15",
        className,
      )}
    >
      <Icon strokeWidth={2} />
    </span>
  );
}

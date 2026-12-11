"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  LogOut,
  Receipt,
  Settings,
  Wallet,
} from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Logo } from "@/components/branding/logo";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { logoutAction } from "@/features/auth/actions/auth.actions";
import { cn } from "@/lib/utils";

export const WORKSPACE_PRIMARY_NAV = [
  { label: "Overview", href: APP_CONFIG.routes.dashboard, icon: LayoutDashboard },
  { label: "Receipts", href: APP_CONFIG.routes.receipts, icon: Receipt },
  { label: "Expenses", href: APP_CONFIG.routes.expenses, icon: Wallet },
  { label: "Reports", href: APP_CONFIG.routes.reports, icon: FileSpreadsheet },
  { label: "Analytics", href: APP_CONFIG.routes.analytics, icon: BarChart3 },
] as const;

export const WORKSPACE_SECONDARY_NAV = [
  { label: "Settings", href: APP_CONFIG.routes.settings, icon: Settings },
] as const;

interface WorkspaceSidebarProps {
  collapsed: boolean;
  fullName: string;
  email: string;
  initials: string;
}

export function WorkspaceSidebar({
  collapsed,
  fullName,
  email,
  initials,
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function renderNavLink(item: {
    label: string;
    href: string;
    icon: typeof LayoutDashboard;
  }) {
    const Icon = item.icon;
    const isActive =
      pathname === item.href || pathname.startsWith(`${item.href}/`);

    const link = (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          collapsed && "justify-center px-2",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {!collapsed ? <span className="truncate">{item.label}</span> : null}
      </Link>
    );

    if (collapsed) {
      return (
        <Tooltip key={item.href}>
          <TooltipTrigger render={link} />
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      );
    }

    return link;
  }

  return (
    <aside
      aria-label="Workspace sidebar"
      className={cn(
        "hidden shrink-0 flex-col border-r border-border bg-sidebar transition-[width] duration-200 lg:flex",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center border-b border-border",
          collapsed ? "justify-center px-2" : "px-5"
        )}
      >
        <Link
          href={APP_CONFIG.routes.dashboard}
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="LedgerIQ Dashboard"
        >
          <Logo iconOnly={collapsed} />
        </Link>
      </div>

      <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
        <div className="space-y-6">
          <nav aria-label="Primary workspace navigation" className="space-y-1">
            {WORKSPACE_PRIMARY_NAV.map((item) => renderNavLink(item))}
          </nav>

          <div className="border-t border-border pt-4">
            <nav
              aria-label="Secondary workspace navigation"
              className="space-y-1"
            >
              {WORKSPACE_SECONDARY_NAV.map((item) => renderNavLink(item))}
            </nav>
          </div>
        </div>

        <div className="border-t border-border pt-3">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2 py-2",
              collapsed && "justify-center px-0"
            )}
          >
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
            >
              {initials}
            </span>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {fullName || "LedgerIQ User"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {email}
                </p>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              startTransition(async () => {
                await logoutAction();
              });
            }}
            aria-label="Sign out"
            className={cn(
              "mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              collapsed && "justify-center px-2"
            )}
          >
            {isPending ? (
              <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
            )}
            {!collapsed ? (
              <span>{isPending ? "Signing out..." : "Sign out"}</span>
            ) : null}
          </button>
        </div>
      </div>
    </aside>
  );
}

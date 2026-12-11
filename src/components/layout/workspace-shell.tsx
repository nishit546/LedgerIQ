import type { ReactNode } from "react";
import Link from "next/link";
import {
  BarChart3,
  FileSpreadsheet,
  LayoutDashboard,
  Receipt,
  Settings,
  Wallet,
} from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { Logo } from "@/components/branding/logo";
import { cn } from "@/lib/utils";

const WORKSPACE_NAV = [
  { label: "Dashboard", href: APP_CONFIG.routes.dashboard, icon: LayoutDashboard },
  { label: "Receipts", href: APP_CONFIG.routes.receipts, icon: Receipt },
  { label: "Expenses", href: APP_CONFIG.routes.expenses, icon: Wallet },
  { label: "Reports", href: APP_CONFIG.routes.reports, icon: FileSpreadsheet },
  { label: "Analytics", href: APP_CONFIG.routes.analytics, icon: BarChart3 },
  { label: "Settings", href: APP_CONFIG.routes.settings, icon: Settings },
] as const;

interface WorkspaceShellProps {
  title: string;
  subtitle?: string;
  activeHref?: string;
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * Shared workspace layout foundation prepared for Phase 05 dashboard implementation.
 */
export function WorkspaceShell({
  title,
  subtitle,
  activeHref,
  actions,
  children,
}: WorkspaceShellProps) {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-sidebar lg:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link href={APP_CONFIG.routes.home}>
            <Logo />
          </Link>
        </div>
        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 p-3">
          {WORKSPACE_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-6">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            {subtitle ? (
              <p className="truncate text-xs text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </div>
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

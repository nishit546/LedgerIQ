"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { UserMenu } from "@/components/layout/user-menu";

const ROUTE_TITLES: Record<string, string> = {
  [APP_CONFIG.routes.dashboard]: "Overview",
  [APP_CONFIG.routes.receipts]: "Receipts",
  [APP_CONFIG.routes.expenses]: "Expenses",
  [APP_CONFIG.routes.reports]: "Reports",
  [APP_CONFIG.routes.analytics]: "Analytics",
  [APP_CONFIG.routes.settings]: "Account Settings",
};

interface WorkspaceHeaderProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobileMenu: () => void;
  fullName: string;
  email: string;
  initials: string;
}

export function WorkspaceHeader({
  collapsed,
  onToggleCollapse,
  onOpenMobileMenu,
  fullName,
  email,
  initials,
}: WorkspaceHeaderProps) {
  const pathname = usePathname();
  const currentTitle = ROUTE_TITLES[pathname] ?? "Workspace";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-4" aria-hidden="true" />
          )}
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <Link
            href={APP_CONFIG.routes.dashboard}
            className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            {APP_CONFIG.name}
          </Link>
          <ChevronRight
            className="hidden size-3.5 text-muted-foreground sm:inline"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-foreground">
            {currentTitle}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <UserMenu fullName={fullName} email={email} initials={initials} />
      </div>
    </header>
  );
}

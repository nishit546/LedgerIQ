"use client";

import { useState, type ReactNode } from "react";
import { WorkspaceSidebar } from "@/components/layout/workspace-sidebar";
import { WorkspaceHeader } from "@/components/layout/workspace-header";
import { MobileNavigation } from "@/components/layout/mobile-navigation";

const SIDEBAR_STORAGE_KEY = "ledgeriq.sidebar.collapsed";

interface WorkspaceShellClientProps {
  fullName: string;
  email: string;
  initials: string;
  children: ReactNode;
}

export function WorkspaceShellClient({
  fullName,
  email,
  initials,
  children,
}: WorkspaceShellClientProps) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  return (
    <div className="flex min-h-screen bg-background">
      <WorkspaceSidebar
        collapsed={collapsed}
        fullName={fullName}
        email={email}
        initials={initials}
      />

      <MobileNavigation
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        fullName={fullName}
        email={email}
        initials={initials}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <WorkspaceHeader
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
          onOpenMobileMenu={() => setMobileOpen(true)}
          fullName={fullName}
          email={email}
          initials={initials}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

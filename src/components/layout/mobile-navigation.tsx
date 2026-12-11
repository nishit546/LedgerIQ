"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, LogOut, X } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { APP_CONFIG } from "@/constants/app";
import { Logo } from "@/components/branding/logo";
import {
  WORKSPACE_PRIMARY_NAV,
  WORKSPACE_SECONDARY_NAV,
} from "@/components/layout/workspace-sidebar";
import { logoutAction } from "@/features/auth/actions/auth.actions";
import { cn } from "@/lib/utils";

interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
  fullName: string;
  email: string;
  initials: string;
}

export function MobileNavigation({
  open,
  onClose,
  fullName,
  email,
  initials,
}: MobileNavigationProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) {
      window.addEventListener("keydown", onKeyDown);
    }
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open ? (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace navigation">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 bg-slate-950/40"
              onClick={onClose}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-border bg-sidebar shadow-lg"
            >
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <Link href={APP_CONFIG.routes.dashboard} onClick={onClose}>
                  <Logo />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close navigation menu"
                  className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
                <div className="space-y-6">
                  <nav aria-label="Mobile primary navigation" className="space-y-1">
                    {WORKSPACE_PRIMARY_NAV.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onClose}
                          aria-current={isActive ? "page" : undefined}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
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

                  <div className="border-t border-border pt-4">
                    <nav aria-label="Mobile secondary navigation" className="space-y-1">
                      {WORKSPACE_SECONDARY_NAV.map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname === item.href;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={onClose}
                            className={cn(
                              "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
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
                  </div>
                </div>

                <div className="border-t border-border pt-3">
                  <div className="flex items-center gap-2.5 px-2 py-2">
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
                    >
                      {initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {fullName || "LedgerIQ User"}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await logoutAction();
                      });
                    }}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium text-destructive transition-colors hover:bg-muted"
                  >
                    {isPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <LogOut className="size-4" aria-hidden="true" />
                    )}
                    <span>{isPending ? "Signing out..." : "Sign out"}</span>
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </MotionConfig>
  );
}

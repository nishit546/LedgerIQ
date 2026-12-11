"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ChevronDown, Loader2, LogOut, Settings } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/features/auth/actions/auth.actions";

interface UserMenuProps {
  fullName: string;
  email: string;
  initials: string;
}

export function UserMenu({ fullName, email, initials }: UserMenuProps) {
  const [isPending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
        >
          {initials}
        </span>
        <span className="hidden max-w-[140px] truncate text-xs font-medium text-foreground sm:inline">
          {fullName || email}
        </span>
        <ChevronDown
          className="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2.5 py-2">
          <p className="truncate text-xs font-semibold text-foreground">
            {fullName || "LedgerIQ User"}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">{email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          render={<Link href={APP_CONFIG.routes.settings} />}
          className="cursor-pointer gap-2 text-xs"
        >
          <Settings className="size-3.5" aria-hidden="true" />
          Account settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              await logoutAction();
            });
          }}
          className="cursor-pointer gap-2 text-xs text-destructive focus:text-destructive"
        >
          {isPending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="size-3.5" aria-hidden="true" />
          )}
          {isPending ? "Signing out..." : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

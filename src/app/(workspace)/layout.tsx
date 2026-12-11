import type { ReactNode } from "react";
import { APP_CONFIG } from "@/constants/app";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { WorkspaceShellClient } from "@/components/layout/workspace-shell-client";

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return "LQ";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default async function WorkspaceLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const user = await requireAuthenticatedUser(APP_CONFIG.routes.dashboard);
  const userProfile = await getCurrentUserProfile();
  const fullName =
    userProfile?.profile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "");
  const email = user.email ?? "";
  const initials = getInitials(fullName, email);

  return (
    <WorkspaceShellClient
      fullName={fullName}
      email={email}
      initials={initials}
    >
      {children}
    </WorkspaceShellClient>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/constants/app";
import { getCurrentUserProfile } from "@/lib/auth/get-profile";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import { ProfileSettingsForm } from "@/features/auth/components/profile-settings-form";
import { LogoutButton } from "@/features/auth/components/logout-button";

export const metadata: Metadata = {
  title: "Account Settings",
  description: "Manage your LedgerIQ profile, currency, and timezone.",
};

export default async function SettingsPage() {
  const user = await requireAuthenticatedUser(APP_CONFIG.routes.settings);
  const data = await getCurrentUserProfile();
  const profile = data?.profile;

  const fullName =
    profile?.full_name ??
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "");
  const createdAt = (profile?.created_at ?? user.created_at ?? "").slice(
    0,
    10
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            href={APP_CONFIG.routes.dashboard}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            Account Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your personal details and default financial preferences.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-2xs">
        <ProfileSettingsForm
          email={user.email ?? ""}
          initialFullName={fullName}
          initialCurrency={profile?.preferred_currency ?? "INR"}
          initialTimezone={profile?.timezone ?? "Asia/Kolkata"}
          createdAt={createdAt || "—"}
        />
      </div>

      <div className="flex items-center justify-between rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Session</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Sign out of your LedgerIQ session on this browser.
          </p>
        </div>
        <LogoutButton />
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getAuthenticatedUser } from "@/lib/auth/get-user";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = {
  title: "Set new password",
  description: "Set a new password for your LedgerIQ account.",
};

export default async function ResetPasswordPage() {
  const [user, cookieStore] = await Promise.all([
    getAuthenticatedUser(),
    cookies(),
  ]);

  const hasRecoveryMarker =
    cookieStore.get("ledgeriq_recovery_flow")?.value === "1";

  // Prevent ordinary authenticated sessions from being treated as recovery flows.
  const recoveryValid = Boolean(user && hasRecoveryMarker);

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password to secure your LedgerIQ workspace."
    >
      <ResetPasswordForm recoveryValid={recoveryValid} />
    </AuthLayout>
  );
}

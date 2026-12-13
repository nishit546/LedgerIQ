import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APP_CONFIG } from "@/constants/app";
import { getAuthenticatedUser } from "@/lib/auth/get-user";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSafeRedirectPath } from "@/features/auth/utils/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your LedgerIQ workspace.",
};

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  oauth_cancelled: "Google sign-in was cancelled.",
  oauth_failed: "Google sign-in could not be completed. Please try again.",
  oauth_missing_code: "Missing authorization code from Google sign-in.",
  oauth_exchange_failed:
    "Google sign-in session could not be verified. Please try again.",
  auth_not_configured:
    "Authentication service is not configured in this environment yet.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; reset?: string }>;
}) {
  const user = await getAuthenticatedUser();
  const params = await searchParams;
  const safeNext = getSafeRedirectPath(params.next, APP_CONFIG.routes.dashboard);

  if (user) {
    redirect(safeNext);
  }

  const initialError = params.error
    ? LOGIN_ERROR_MESSAGES[params.error] ?? "Unable to complete sign in."
    : null;
  const initialSuccess =
    params.reset === "success"
      ? "Your password has been updated. Sign in with your new password."
      : null;

  return (
    <AuthLayout
      title="Sign in to LedgerIQ"
      subtitle="Access your receipts, expenses, and verified reports."
    >
      <LoginForm
        nextPath={params.next ? safeNext : null}
        initialError={initialError}
        initialSuccess={initialSuccess}
      />
    </AuthLayout>
  );
}

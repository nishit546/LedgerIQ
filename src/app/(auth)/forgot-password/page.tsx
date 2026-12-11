import type { Metadata } from "next";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your LedgerIQ account.",
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const initialError =
    params.error === "expired_recovery"
      ? "Your password reset link is invalid or has expired. Please request a new one."
      : null;

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email address and we will send you a recovery link."
    >
      <ForgotPasswordForm initialError={initialError} />
    </AuthLayout>
  );
}

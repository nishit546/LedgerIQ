import type { Metadata } from "next";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { VerifyEmailCard } from "@/features/auth/components/verify-email-card";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Confirm your email address to activate your LedgerIQ account.",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string }>;
}) {
  const params = await searchParams;
  const initialError =
    params.error === "expired_token" || params.error === "invalid_token"
      ? "That verification link is invalid or has expired. Enter your email below to request a new link."
      : null;

  return (
    <AuthLayout
      title="Check your inbox"
      subtitle="Confirm your email address to finish setting up your LedgerIQ account."
    >
      <VerifyEmailCard
        initialEmail={params.email}
        initialError={initialError}
      />
    </AuthLayout>
  );
}

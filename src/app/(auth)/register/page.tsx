import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APP_CONFIG } from "@/constants/app";
import { getAuthenticatedUser } from "@/lib/auth/get-user";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your private LedgerIQ expense workspace.",
};

export default async function RegisterPage() {
  const user = await getAuthenticatedUser();
  if (user) {
    redirect(APP_CONFIG.routes.dashboard);
  }

  return (
    <AuthLayout
      title="Create your LedgerIQ account"
      subtitle="Start organizing receipts and expense reports securely."
    >
      <RegisterForm />
    </AuthLayout>
  );
}

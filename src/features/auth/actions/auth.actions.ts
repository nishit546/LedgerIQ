"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { APP_CONFIG } from "@/constants/app";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";
import {
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type ProfileUpdateInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "@/features/auth/schemas/auth.schema";
import { mapAuthErrorMessage } from "@/features/auth/utils/auth-errors";
import { getSafeRedirectPath } from "@/features/auth/utils/safe-redirect";

export interface AuthActionResult {
  error?: string;
  success?: string;
}

const RECOVERY_COOKIE_NAME = "ledgeriq_recovery_flow";

async function getTrustedOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
  const proto = hdrs.get("x-forwarded-proto") ?? "http";
  if (host) {
    return `${proto}://${host}`;
  }
  return "http://localhost:3000";
}

export async function loginAction(
  input: LoginInput,
  nextPath?: string | null
): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid login details.",
    };
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Authentication service is not configured yet. Configure Supabase environment variables first.",
    };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: mapAuthErrorMessage(error, "login") };
  }

  revalidatePath("/", "layout");
  redirect(getSafeRedirectPath(nextPath, APP_CONFIG.routes.dashboard));
}

export async function registerAction(
  input: RegisterInput
): Promise<AuthActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid registration details.",
    };
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Authentication service is not configured yet. Configure Supabase environment variables first.",
    };
  }

  const origin = await getTrustedOrigin();

  // Do not send confirmPassword to external services.
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${origin}${APP_CONFIG.routes.authConfirm}`,
    },
  });

  if (error) {
    return { error: mapAuthErrorMessage(error, "register") };
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect(APP_CONFIG.routes.dashboard);
  }

  redirect(
    `${APP_CONFIG.routes.verifyEmail}?email=${encodeURIComponent(parsed.data.email)}`
  );
}

export async function forgotPasswordAction(
  input: ForgotPasswordInput
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Authentication service is not configured yet. Configure Supabase environment variables first.",
    };
  }

  const origin = await getTrustedOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin}${APP_CONFIG.routes.authConfirm}?next=${encodeURIComponent(
        APP_CONFIG.routes.resetPassword
      )}`,
    }
  );

  if (error && (error.status === 429 || error.message?.toLowerCase().includes("rate"))) {
    return { error: mapAuthErrorMessage(error, "forgot_password") };
  }

  // Neutral response to prevent account enumeration.
  return {
    success:
      "If an account exists for this email address, a password reset link has been sent.",
  };
}

export async function resendVerificationAction(
  email: string
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse({ email });
  if (!parsed.success) {
    return { error: "Enter a valid email address to resend verification." };
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Authentication service is not configured yet. Configure Supabase environment variables first.",
    };
  }

  const origin = await getTrustedOrigin();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${origin}${APP_CONFIG.routes.authConfirm}`,
    },
  });

  if (error && (error.status === 429 || error.message?.toLowerCase().includes("rate"))) {
    return { error: mapAuthErrorMessage(error, "verify") };
  }

  return {
    success:
      "If an unverified account exists for this email, a new verification link has been sent.",
  };
}

export async function resetPasswordAction(
  input: ResetPasswordInput
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid password details.",
    };
  }

  const cookieStore = await cookies();
  const hasRecoveryFlow =
    cookieStore.get(RECOVERY_COOKIE_NAME)?.value === "1";

  if (!hasRecoveryFlow) {
    return {
      error:
        "Invalid or expired password recovery session. Please request a new reset link.",
    };
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return {
      error:
        "Authentication service is not configured yet. Configure Supabase environment variables first.",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error:
        "Your password recovery link has expired. Please request a new reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { error: mapAuthErrorMessage(error, "reset_password") };
  }

  cookieStore.delete(RECOVERY_COOKIE_NAME);
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect(`${APP_CONFIG.routes.login}?reset=success`);
}

export async function logoutAction(): Promise<void> {
  const supabase = await tryCreateSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }

  const cookieStore = await cookies();
  cookieStore.delete(RECOVERY_COOKIE_NAME);

  revalidatePath("/", "layout");
  redirect(APP_CONFIG.routes.home);
}

export async function updateProfileAction(
  input: ProfileUpdateInput
): Promise<AuthActionResult> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid profile details.",
    };
  }

  const user = await requireAuthenticatedUser(APP_CONFIG.routes.settings);
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return { error: "Database service is not configured." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      preferred_currency: parsed.data.preferredCurrency,
      timezone: parsed.data.timezone,
    })
    .eq("id", user.id);

  if (error) {
    return { error: "Unable to update profile preferences right now." };
  }

  revalidatePath(APP_CONFIG.routes.settings);
  revalidatePath(APP_CONFIG.routes.dashboard);

  return { success: "Profile preferences updated." };
}

/**
 * Maps Supabase Auth errors into safe, user-facing messages without leaking
 * internal provider details or confirming account existence on sensitive flows.
 */
export function mapAuthErrorMessage(
  error: { message?: string; code?: string; status?: number } | null | undefined,
  context: "login" | "register" | "forgot_password" | "reset_password" | "oauth" | "verify"
): string {
  if (!error) {
    return "An unexpected authentication error occurred. Please try again.";
  }

  const message = (error.message ?? "").toLowerCase();
  const code = (error.code ?? "").toLowerCase();

  if (error.status === 429 || code.includes("rate_limit") || message.includes("rate limit")) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  if (message.includes("provider is not enabled") || message.includes("unsupported provider")) {
    return "This sign-in provider is not configured in the Supabase project yet.";
  }

  if (context === "login") {
    if (message.includes("email not confirmed")) {
      return "Please verify your email address before signing in.";
    }
    if (
      message.includes("invalid login credentials") ||
      code === "invalid_credentials"
    ) {
      return "Invalid email address or password.";
    }
    return "Unable to sign in right now. Please check your credentials and try again.";
  }

  if (context === "register") {
    // Do not confirm whether an email already exists.
    if (message.includes("password")) {
      return "Password does not meet the minimum security requirements.";
    }
    return "Unable to complete registration. Please check your details and try again.";
  }

  if (context === "reset_password") {
    if (message.includes("same password") || message.includes("different from the old")) {
      return "Please choose a new password that differs from your current password.";
    }
    if (message.includes("expired") || message.includes("session")) {
      return "Your password recovery session has expired. Please request a new reset link.";
    }
    return "Unable to update your password. Please request a new reset link.";
  }

  if (context === "oauth") {
    return "Google sign-in could not be completed. Please try again.";
  }

  if (context === "verify") {
    if (message.includes("expired") || message.includes("invalid")) {
      return "This verification link is invalid or has expired. Please request a new one.";
    }
    return "Unable to verify your email right now. Please try again.";
  }

  return "Unable to process your request. Please try again.";
}

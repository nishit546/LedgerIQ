import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { APP_CONFIG } from "@/constants/app";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/features/auth/utils/safe-redirect";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "recovery",
  "email",
  "email_change",
  "invite",
]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type") as EmailOtpType | null;
  const next = getSafeRedirectPath(
    searchParams.get("next"),
    APP_CONFIG.routes.dashboard
  );

  if (!tokenHash || !rawType || !ALLOWED_OTP_TYPES.has(rawType)) {
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.verifyEmail}?error=invalid_token`
    );
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.login}?error=auth_not_configured`
    );
  }

  const { error } = await supabase.auth.verifyOtp({
    type: rawType,
    token_hash: tokenHash,
  });

  if (error) {
    const target =
      rawType === "recovery"
        ? `${origin}${APP_CONFIG.routes.forgotPassword}?error=expired_recovery`
        : `${origin}${APP_CONFIG.routes.verifyEmail}?error=expired_token`;
    return NextResponse.redirect(target);
  }

  if (rawType === "recovery") {
    const cookieStore = await cookies();
    cookieStore.set("ledgeriq_recovery_flow", "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 15, // 15 minutes
    });
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.resetPassword}`
    );
  }

  return NextResponse.redirect(`${origin}${next}`);
}

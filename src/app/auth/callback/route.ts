import { NextResponse, type NextRequest } from "next/server";
import { APP_CONFIG } from "@/constants/app";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/features/auth/utils/safe-redirect";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const next = getSafeRedirectPath(
    searchParams.get("next"),
    APP_CONFIG.routes.dashboard
  );

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.login}?error=oauth_cancelled`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.login}?error=oauth_missing_code`
    );
  }

  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.login}?error=auth_not_configured`
    );
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.login}?error=oauth_exchange_failed`
    );
  }

  return NextResponse.redirect(`${origin}${next}`);
}

import { NextResponse, type NextRequest } from "next/server";
import { APP_CONFIG } from "@/constants/app";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/features/auth/utils/safe-redirect";

function resolveRequestOrigin(request: NextRequest, fallbackOrigin: string): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  if (forwardedHost) {
    const cleanHost = forwardedHost.split(",")[0].trim();
    const cleanProto = forwardedProto.split(",")[0].trim();
    if (cleanHost) {
      return `${cleanProto}://${cleanHost}`;
    }
  }
  return fallbackOrigin;
}

export async function GET(request: NextRequest) {
  const parsedUrl = new URL(request.url);
  const origin = resolveRequestOrigin(request, parsedUrl.origin);
  const code = parsedUrl.searchParams.get("code");
  const oauthError = parsedUrl.searchParams.get("error");
  const next = getSafeRedirectPath(
    parsedUrl.searchParams.get("next"),
    APP_CONFIG.routes.dashboard
  );

  if (oauthError) {
    const errorCode =
      oauthError === "access_denied" ? "oauth_cancelled" : "oauth_failed";
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.login}?error=${errorCode}`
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

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      `${origin}${APP_CONFIG.routes.login}?error=oauth_exchange_failed`
    );
  }

  // Ensure Google OAuth metadata (`name` / `full_name`, `picture` / `avatar_url`)
  // populates the user's existing profile row without overwriting manual edits.
  const user = data?.user;
  if (user) {
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const metaName =
      (typeof meta.full_name === "string" && meta.full_name.trim()) ||
      (typeof meta.name === "string" && meta.name.trim()) ||
      null;
    const metaAvatar =
      (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
      (typeof meta.picture === "string" && meta.picture.trim()) ||
      null;

    if (metaName || metaAvatar) {
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (existingProfile) {
        const updates: { full_name?: string; avatar_url?: string } = {};
        if (!existingProfile.full_name?.trim() && metaName) {
          updates.full_name = metaName;
        }
        if (!existingProfile.avatar_url && metaAvatar) {
          updates.avatar_url = metaAvatar;
        }
        if (Object.keys(updates).length > 0) {
          await supabase
            .from("profiles")
            .update(updates)
            .eq("id", user.id);
        }
      }
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}

import { NextResponse } from "next/server";
import { APP_CONFIG } from "@/constants/app";
import { getServiceConfigurationStatus } from "@/lib/env";
import { tryCreateSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SupabaseHealthStatus = "not_configured" | "connected" | "unreachable";

async function checkSupabaseConnectivity(): Promise<SupabaseHealthStatus> {
  const supabase = await tryCreateSupabaseServerClient();
  if (!supabase) {
    return "not_configured";
  }

  try {
    // Minimal non-sensitive check against public/RLS-protected endpoint.
    // Even if an unauthenticated request returns 0 rows, an HTTP response from
    // PostgREST confirms network + project reachability without exposing data.
    const { error } = await supabase
      .from("categories")
      .select("id", { head: true, count: "exact" })
      .limit(1);

    if (error && error.code === "PGRST000") {
      return "unreachable";
    }

    return "connected";
  } catch {
    return "unreachable";
  }
}

export async function GET() {
  const configStatus = getServiceConfigurationStatus();
  const supabaseStatus = await checkSupabaseConnectivity();

  return NextResponse.json(
    {
      application: APP_CONFIG.name,
      version: APP_CONFIG.version,
      status: "ok",
      timestamp: new Date().toISOString(),
      services: {
        app: "operational",
        supabase: supabaseStatus,
        gemini: configStatus.gemini,
      },
    },
    { status: 200 }
  );
}

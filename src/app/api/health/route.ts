import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
} as const;

export async function GET() {
  try {
    const env = getPublicEnv();
    const supabase = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    const { error } = await supabase.from("tags").select("id").is("user_id", null).limit(1);

    if (error) {
      return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE_HEADERS });
    }

    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
  } catch {
    // Graceful 503 when local DB/env is not provisioned yet (e.g. Phase 0 before Phase 1).
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE_HEADERS });
  }
}

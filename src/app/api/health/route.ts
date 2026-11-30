import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
} as const;

export async function GET() {
  try {
    const env = getPublicEnv();
    const supabase = createClient<Database>(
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
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE_HEADERS });
  }
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DishesSkeleton, DishesView } from "@/components/features/dishes/DishesView";
import { APP_NAME } from "@/lib/constants";
import { listDishes } from "@/lib/services/dishes.service";
import { listTags } from "@/lib/services/tags.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Your dishes · ${APP_NAME}`,
};

export default async function DishesPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const [initialDishes, initialTags] = await Promise.all([
    listDishes(supabase, user.id, {}),
    listTags(supabase, user.id),
  ]);

  return (
    <Suspense fallback={<DishesSkeleton />}>
      <DishesView initialDishes={initialDishes} initialTags={initialTags} />
    </Suspense>
  );
}

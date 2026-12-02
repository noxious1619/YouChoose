import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DishForm } from "@/components/features/dishes/DishForm";
import { APP_NAME } from "@/lib/constants";
import { listDishes, listIngredients } from "@/lib/services/dishes.service";
import { listTags } from "@/lib/services/tags.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Add dish · ${APP_NAME}`,
};

export default async function NewDishPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const [initialTags, initialIngredients, existingDishes] = await Promise.all([
    listTags(supabase, user.id),
    listIngredients(supabase, user.id),
    listDishes(supabase, user.id, {}),
  ]);

  return (
    <DishForm
      initialTags={initialTags}
      initialIngredients={initialIngredients}
      existingDishCount={existingDishes.length}
    />
  );
}

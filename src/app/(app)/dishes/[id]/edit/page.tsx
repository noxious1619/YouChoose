import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DishForm } from "@/components/features/dishes/DishForm";
import { AppError } from "@/lib/api/errors";
import { APP_NAME } from "@/lib/constants";
import { getDishById, listIngredients } from "@/lib/services/dishes.service";
import { listTags } from "@/lib/services/tags.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Edit dish · ${APP_NAME}`,
};

export default async function EditDishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  let data: Awaited<
    Promise<
      [
        Awaited<ReturnType<typeof getDishById>>,
        Awaited<ReturnType<typeof listTags>>,
        Awaited<ReturnType<typeof listIngredients>>,
      ]
    >
  >;
  try {
    data = await Promise.all([
      getDishById(supabase, user.id, parsedId.data),
      listTags(supabase, user.id),
      listIngredients(supabase, user.id),
    ]);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const [dish, initialTags, initialIngredients] = data;

  return (
    <DishForm
      initialDish={dish}
      initialTags={initialTags}
      initialIngredients={initialIngredients}
    />
  );
}

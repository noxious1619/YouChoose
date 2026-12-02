import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DishDetailView } from "@/components/features/dishes/DishDetailView";
import { AppError } from "@/lib/api/errors";
import { APP_NAME } from "@/lib/constants";
import { getDishById } from "@/lib/services/dishes.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Dish details · ${APP_NAME}`,
};

export default async function DishDetailPage({ params }: { params: Promise<{ id: string }> }) {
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

  let dish;
  try {
    dish = await getDishById(supabase, user.id, parsedId.data);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  return <DishDetailView dishId={dish.id} initialDish={dish} />;
}

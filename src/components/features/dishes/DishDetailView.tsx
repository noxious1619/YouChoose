"use client";

import { useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DeleteDishDialog } from "@/components/features/dishes/DeleteDishDialog";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DishImage } from "@/components/ui/DishImage";
import { IconButton } from "@/components/ui/IconButton";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/Menu";
import { PeopleToggle } from "@/components/ui/PeopleToggle";
import { TagChip } from "@/components/ui/TagChip";
import { toast } from "@/components/ui/Toaster";
import { YouTubeFacade } from "@/components/ui/YouTubeFacade";
import { DISHES_QUERY_KEYS, useDeleteDishMutation, useDishQuery } from "@/hooks/useDishes";
import { ApiClientError } from "@/lib/api/fetcher";
import { formatIngredientQuantity } from "@/lib/domain/format";
import type { DishDTO } from "@/types/api";

/**
 * Full Dish Detail screen (`S6`, docs/01 §6, docs/04 §7.3, `AC-DISH-05..06`, `AC-IMG-03`).
 */
export function DishDetailView({ dishId, initialDish }: { dishId: string; initialDish: DishDTO }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: dish = initialDish, isError, refetch } = useDishQuery(dishId, initialDish);
  const deleteDish = useDeleteDishMutation();

  const [servings, setServings] = useState(1);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const retriedUrlsRef = useRef<Set<string>>(new Set());

  function handleImageError() {
    const url = dish.imageUrl;
    if (!url || retriedUrlsRef.current.has(url)) return;
    retriedUrlsRef.current.add(url);
    void queryClient.invalidateQueries({ queryKey: DISHES_QUERY_KEYS.detail(dishId) });
  }

  async function handleConfirmDelete() {
    try {
      await deleteDish.mutateAsync(dish.id);
      setConfirmDeleteOpen(false);
      toast.success("Dish deleted");
      router.push("/dishes");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Couldn't delete dish. Try again.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={dish.name}
        backHref="/dishes"
        backLabel="Back to dishes"
        actions={
          <>
            <div className="hidden items-center gap-2.5 md:flex">
              <Button
                variant="secondary"
                leftIcon={<Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                onClick={() => router.push(`/dishes/${dish.id}/edit`)}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                leftIcon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                Delete
              </Button>
            </div>

            <div className="md:hidden">
              <Menu
                trigger={
                  <IconButton label="Dish actions" variant="secondary" shape="circle">
                    <MoreHorizontal aria-hidden="true" className="size-5" strokeWidth={2.25} />
                  </IconButton>
                }
              >
                <MenuItem
                  icon={<Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={() => router.push(`/dishes/${dish.id}/edit`)}
                >
                  Edit dish
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  destructive
                  icon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={() => setConfirmDeleteOpen(true)}
                >
                  Delete dish
                </MenuItem>
              </Menu>
            </div>
          </>
        }
      />

      {isError ? (
        <Banner
          tone="error"
          title="Couldn't refresh dish details"
          action={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Showing your last loaded version.
        </Banner>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-4">
          <Card padding="none" className="overflow-hidden">
            <DishImage
              dishId={dish.id}
              dishName={dish.name}
              imageUrl={dish.imageUrl}
              variant="card"
              onImageError={handleImageError}
            />
          </Card>

          {dish.tags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {dish.tags.map((tag) => (
                <TagChip key={tag.id} color={tag.color} leadingDot>
                  {tag.name}
                </TagChip>
              ))}
            </div>
          ) : null}
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <div className="flex flex-col gap-3 border-b-2 border-polar pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-h2 font-extrabold text-eel">Ingredients</h2>
                <p className="mt-0.5 text-small font-semibold text-wolf">
                  {servings === 1 ? "Per person" : `For ${servings} people`}
                </p>
              </div>
              <div className="w-full sm:w-64">
                <PeopleToggle
                  value={servings}
                  onChange={setServings}
                  ariaLabel="Scale ingredient quantities for people"
                />
              </div>
            </div>

            <ul className="mt-3 divide-y-2 divide-polar">
              {dish.ingredients.map((ingredient) => {
                const scaledQuantity =
                  ingredient.unit === "pinch" || ingredient.quantity === null
                    ? null
                    : ingredient.quantity * servings;
                const formatted = formatIngredientQuantity(scaledQuantity, ingredient.unit);

                return (
                  <li
                    key={ingredient.id}
                    className="flex items-baseline justify-between gap-4 py-3 first:pt-1 last:pb-1"
                  >
                    <span className="min-w-0 font-bold text-eel break-words">
                      {ingredient.name}
                    </span>
                    <span className="shrink-0 tabular-nums font-extrabold text-wolf">
                      {formatted}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>

          {dish.instructions ? (
            <Card>
              <h2 className="text-h2 font-extrabold text-eel">Instructions</h2>
              <p className="mt-3 whitespace-pre-wrap text-body leading-relaxed text-eel break-words">
                {dish.instructions}
              </p>
            </Card>
          ) : null}

          {dish.youtubeVideoId && dish.youtubeUrl ? (
            <Card>
              <h2 className="mb-3 text-h2 font-extrabold text-eel">Video</h2>
              <YouTubeFacade
                videoId={dish.youtubeVideoId}
                canonicalUrl={dish.youtubeUrl}
                dishName={dish.name}
              />
            </Card>
          ) : null}
        </div>
      </div>

      <DeleteDishDialog
        dish={dish}
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        isDeleting={deleteDish.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

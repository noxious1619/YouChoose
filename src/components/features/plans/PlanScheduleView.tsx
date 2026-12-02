"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Calendar, Check, Download, MoreHorizontal, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AddMealDialog } from "@/components/features/plans/AddMealDialog";
import { DateStrip } from "@/components/features/plans/DateStrip";
import { DayCard } from "@/components/features/plans/DayCard";
import { DeletePlanDialog } from "@/components/features/plans/DeletePlanDialog";
import { PlanTimeframePill } from "@/components/features/plans/PlanTimeframePill";
import { RenamePlanDialog } from "@/components/features/plans/RenamePlanDialog";
import { ReshuffleDialog } from "@/components/features/plans/ReshuffleDialog";
import { StartDateDialog } from "@/components/features/plans/StartDateDialog";
import { SwapDishPicker } from "@/components/features/plans/SwapDishPicker";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/Menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { toast } from "@/components/ui/Toaster";
import { useDishesIndexQuery } from "@/hooks/useDishes";
import {
  PLANS_QUERY_KEYS,
  useAddDaySlotMutation,
  useDeletePlanMutation,
  usePlanQuery,
  usePlanWarningsQuery,
  useRemovePlanSlotMutation,
  useRerollPlanSlotMutation,
  useReshufflePlanMutation,
  useSwapSlotDishMutation,
} from "@/hooks/usePlans";
import { useTagsQuery } from "@/hooks/useTags";
import { ApiClientError } from "@/lib/api/fetcher";
import { formatDateRangeLabel } from "@/lib/domain/dates";
import { formatPlanDownloadText, slugifyPlanFilename } from "@/lib/domain/format";
import { deriveEmptySlotsBanner } from "@/lib/domain/plan-preview";
import type {
  DishIndexItem,
  DishSearchResult,
  PlanDTO,
  PlanDayDTO,
  PlanSlotDTO,
  TagDTO,
} from "@/types/api";

function groupMonthDays(days: readonly PlanDayDTO[]) {
  const groups: Array<{ label: string; days: PlanDayDTO[] }> = [];
  for (let start = 0; start < days.length; start += 7) {
    const slice = days.slice(start, start + 7);
    const first = start + 1;
    const last = start + slice.length;
    groups.push({
      label: `Days ${first}–${last}`,
      days: [...slice],
    });
  }
  return groups;
}

/**
 * Unified Plan Schedule screen (`S10`, `DEC-001` `.txt` export, `DEC-002` View/Edit toggle,
 * docs/01 §6, docs/04 §5.6 & §7.7, docs/07 #8/#12/#32/#35).
 */
export function PlanScheduleView({
  planId,
  initialPlan,
  initialDishes,
  initialTags,
}: {
  planId: string;
  initialPlan: PlanDTO;
  initialDishes: DishSearchResult[];
  initialTags: TagDTO[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: plan = initialPlan, isError, refetch } = usePlanQuery(planId, initialPlan);
  const { data: warnings = [] } = usePlanWarningsQuery(planId);
  const { data: dishes = initialDishes } = useDishesIndexQuery(initialDishes);
  const { data: tags = initialTags } = useTagsQuery(initialTags);

  const deletePlan = useDeletePlanMutation();
  const reshufflePlan = useReshufflePlanMutation(planId);
  const swapSlot = useSwapSlotDishMutation(planId);
  const rerollSlot = useRerollPlanSlotMutation(planId);
  const removeSlot = useRemovePlanSlotMutation(planId);
  const addDaySlot = useAddDaySlotMutation(planId);

  const [editMode, setEditMode] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [renameOpen, setRenameOpen] = useState(false);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [reshuffleOpen, setReshuffleOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [swappingTarget, setSwappingTarget] = useState<{
    day: PlanDayDTO;
    slot: PlanSlotDTO;
  } | null>(null);
  const [addingDay, setAddingDay] = useState<PlanDayDTO | null>(null);
  const [rerollingSlotId, setRerollingSlotId] = useState<string | null>(null);
  const retriedUrlsRef = useRef<Set<string>>(new Set());

  const poolCountsByTagId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of dishes) {
      for (const tagId of item.dish.tagIds) {
        counts.set(tagId, (counts.get(tagId) ?? 0) + 1);
      }
    }
    return counts;
  }, [dishes]);

  const emptyBanner = useMemo(
    () => deriveEmptySlotsBanner(plan, poolCountsByTagId),
    [plan, poolCountsByTagId],
  );

  const repeatWarnings = useMemo(
    () => warnings.filter((w) => w.code === "SINGLE_DISH_REPEATS"),
    [warnings],
  );

  const clampedDayIndex = Math.min(
    Math.max(selectedDayIndex, 0),
    Math.max(0, plan.days.length - 1),
  );
  const activeMobileDay = plan.days[clampedDayIndex] ?? plan.days[0];
  const monthGroups = useMemo(
    () => (plan.timeframe === "month" ? groupMonthDays(plan.days) : []),
    [plan.timeframe, plan.days],
  );

  const dateRange = formatDateRangeLabel(plan.startDate, plan.endDate);
  const peopleLabel = `${plan.peopleCount} ${plan.peopleCount === 1 ? "person" : "people"}`;

  function handleImageError(imageUrl: string | null) {
    if (!imageUrl || retriedUrlsRef.current.has(imageUrl)) return;
    retriedUrlsRef.current.add(imageUrl);
    void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEYS.detail(planId) });
  }

  function handleDownloadTxt() {
    const text = formatPlanDownloadText(plan);
    const filename = `${slugifyPlanFilename(plan.name)}.txt`;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleFillEmptySlots() {
    try {
      await reshufflePlan.mutateAsync("empty");
      toast.success("Empty meals filled");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    }
  }

  async function handleConfirmReshuffle(scope: "all" | "empty") {
    try {
      await reshufflePlan.mutateAsync(scope);
      setReshuffleOpen(false);
      toast.success(scope === "empty" ? "Empty meals filled" : "Dishes reshuffled");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    }
  }

  async function handleConfirmDeletePlan() {
    try {
      await deletePlan.mutateAsync(plan.id);
      setDeleteOpen(false);
      toast.success("Plan deleted");
      router.push("/plans");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Couldn't delete plan. Try again.");
    }
  }

  async function handleSelectSwapDish(dish: DishIndexItem) {
    const target = swappingTarget;
    if (!target) return;
    setSwappingTarget(null);
    try {
      await swapSlot.mutateAsync({
        slotId: target.slot.id,
        dish: {
          id: dish.id,
          name: dish.name,
          imageUrl: dish.imageUrl,
        },
      });
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    }
  }

  async function handleClearSlot() {
    const target = swappingTarget;
    if (!target) return;
    setSwappingTarget(null);
    try {
      await swapSlot.mutateAsync({ slotId: target.slot.id, dish: null });
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    }
  }

  async function handleRerollSlot(slotId: string) {
    setRerollingSlotId(slotId);
    try {
      const result = await rerollSlot.mutateAsync(slotId);
      if (!result.rerolled) {
        if (result.reason === "ONLY_ONE_DISH") {
          toast.info("Only one dish has this tag.");
        } else if (result.reason === "EMPTY_POOL") {
          toast.info("No dishes have this tag yet.");
        }
      }
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    } finally {
      setRerollingSlotId((current) => (current === slotId ? null : current));
    }
  }

  async function handleRemoveSlot(slotId: string) {
    try {
      await removeSlot.mutateAsync(slotId);
      toast.success("Meal removed");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    }
  }

  async function handleAddMealTag(tagId: string) {
    const targetDay = addingDay;
    if (!targetDay) return;
    try {
      await addDaySlot.mutateAsync({ dayIndex: targetDay.dayIndex, tagId });
      setAddingDay(null);
      toast.success("Meal added");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <PageHeader
          title={plan.name}
          backHref="/plans"
          backLabel="Back to plans"
          className="mb-0"
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant={editMode ? "primary" : "secondary"}
                size="sm"
                leftIcon={
                  editMode ? (
                    <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
                  ) : (
                    <Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />
                  )
                }
                onClick={() => setEditMode((prev) => !prev)}
              >
                {editMode ? "Done" : "Edit plan"}
              </Button>

              <Menu
                trigger={
                  <IconButton label="Plan options" variant="secondary" shape="circle">
                    <MoreHorizontal aria-hidden="true" className="size-5" strokeWidth={2.25} />
                  </IconButton>
                }
              >
                <MenuItem
                  icon={<Pencil aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={() => setRenameOpen(true)}
                >
                  Rename
                </MenuItem>
                <MenuItem
                  icon={<Calendar aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={() => setStartDateOpen(true)}
                >
                  Change start date
                </MenuItem>
                <MenuItem
                  icon={<RefreshCw aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={() => setReshuffleOpen(true)}
                >
                  Reshuffle dishes…
                </MenuItem>
                <MenuItem
                  icon={<Download aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={handleDownloadTxt}
                >
                  Download plan (.txt)
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  destructive
                  icon={<Trash2 aria-hidden="true" className="size-4" strokeWidth={2.25} />}
                  onSelect={() => setDeleteOpen(true)}
                >
                  Delete plan
                </MenuItem>
              </Menu>
            </div>
          }
        />

        <div className="flex flex-wrap items-center gap-2.5 pl-0 md:pl-14">
          <PlanTimeframePill timeframe={plan.timeframe} />
          <span className="text-small font-bold text-wolf">
            {dateRange} · {peopleLabel}
          </span>
        </div>
      </div>

      <Tabs
        value="schedule"
        onValueChange={(next) => {
          if (next === "groceries") {
            router.push(`/plans/${plan.id}/groceries`);
          }
        }}
      >
        <TabsList ariaLabel="Plan sections">
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="groceries">Groceries</TabsTrigger>
        </TabsList>
      </Tabs>

      {isError ? (
        <Banner
          tone="error"
          title="Couldn't refresh this plan"
          action={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Showing your last loaded version.
        </Banner>
      ) : null}

      {emptyBanner ? (
        <Banner
          tone="warning"
          action={
            <Button
              variant="accent"
              size="sm"
              loading={reshufflePlan.isPending}
              onClick={() => void handleFillEmptySlots()}
            >
              Fill empty slots
            </Button>
          }
        >
          {emptyBanner.message}
        </Banner>
      ) : null}

      {repeatWarnings.length > 0 ? (
        <Banner tone="info">
          <div className="space-y-0.5">
            {repeatWarnings.map((warning) => (
              <p key={warning.tagId}>Only one dish has the tag {warning.tagName}, so it repeats.</p>
            ))}
          </div>
        </Banner>
      ) : null}

      {/* Mobile / Tablet (< lg): horizontal DateStrip + focused DayCard */}
      <div className="space-y-4 lg:hidden">
        {plan.days.length > 1 ? (
          <DateStrip
            days={plan.days}
            selectedDayIndex={clampedDayIndex}
            onSelectDay={setSelectedDayIndex}
          />
        ) : null}

        {activeMobileDay ? (
          <DayCard
            day={activeMobileDay}
            editMode={editMode}
            rerollingSlotId={rerollingSlotId}
            variant="card"
            onImageError={handleImageError}
            onSwapSlot={(day, slot) => setSwappingTarget({ day, slot })}
            onRerollSlot={(slotId) => void handleRerollSlot(slotId)}
            onRemoveSlot={(slotId) => void handleRemoveSlot(slotId)}
            onAddMeal={(day) => setAddingDay(day)}
          />
        ) : null}
      </div>

      {/* Desktop (>= lg): Day row cards, grouped in 7-day sections for Month plans */}
      <div className="hidden space-y-6 lg:block">
        {plan.timeframe === "month" ? (
          monthGroups.map((group) => (
            <section key={group.label} className="space-y-3">
              <h2 className="sticky top-0 z-10 bg-polar/95 py-1.5 text-small font-extrabold text-wolf backdrop-blur-sm">
                {group.label}
              </h2>
              <div className="space-y-3">
                {group.days.map((day) => (
                  <DayCard
                    key={day.dayIndex}
                    day={day}
                    editMode={editMode}
                    rerollingSlotId={rerollingSlotId}
                    variant="row"
                    onImageError={handleImageError}
                    onSwapSlot={(d, slot) => setSwappingTarget({ day: d, slot })}
                    onRerollSlot={(slotId) => void handleRerollSlot(slotId)}
                    onRemoveSlot={(slotId) => void handleRemoveSlot(slotId)}
                    onAddMeal={(d) => setAddingDay(d)}
                  />
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="space-y-3">
            {plan.days.map((day) => (
              <DayCard
                key={day.dayIndex}
                day={day}
                editMode={editMode}
                rerollingSlotId={rerollingSlotId}
                variant="row"
                onImageError={handleImageError}
                onSwapSlot={(d, slot) => setSwappingTarget({ day: d, slot })}
                onRerollSlot={(slotId) => void handleRerollSlot(slotId)}
                onRemoveSlot={(slotId) => void handleRemoveSlot(slotId)}
                onAddMeal={(d) => setAddingDay(d)}
              />
            ))}
          </div>
        )}
      </div>

      <SwapDishPicker
        open={Boolean(swappingTarget)}
        onOpenChange={(open) => {
          if (!open) setSwappingTarget(null);
        }}
        slot={swappingTarget?.slot ?? null}
        dayDate={swappingTarget?.day.date ?? plan.startDate}
        dishes={dishes}
        tags={tags}
        isUpdating={swapSlot.isPending}
        onSelectDish={(dish) => void handleSelectSwapDish(dish)}
        onClearSlot={() => void handleClearSlot()}
      />

      <AddMealDialog
        open={Boolean(addingDay)}
        onOpenChange={(open) => {
          if (!open) setAddingDay(null);
        }}
        day={addingDay}
        tags={tags}
        isSubmitting={addDaySlot.isPending}
        onSelectTag={(tagId) => void handleAddMealTag(tagId)}
      />

      <ReshuffleDialog
        open={reshuffleOpen}
        onOpenChange={setReshuffleOpen}
        hasEmptySlots={Boolean(emptyBanner)}
        isSubmitting={reshufflePlan.isPending}
        onConfirm={(scope) => void handleConfirmReshuffle(scope)}
      />

      <RenamePlanDialog
        planId={plan.id}
        currentName={plan.name}
        open={renameOpen}
        onOpenChange={setRenameOpen}
      />

      <StartDateDialog
        planId={plan.id}
        currentStartDate={plan.startDate}
        numDays={plan.numDays}
        open={startDateOpen}
        onOpenChange={setStartDateOpen}
      />

      <DeletePlanDialog
        planName={plan.name}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        isDeleting={deletePlan.isPending}
        onConfirm={() => void handleConfirmDeletePlan()}
      />
    </div>
  );
}

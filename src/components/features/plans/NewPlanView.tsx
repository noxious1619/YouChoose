"use client";

import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PeopleToggle } from "@/components/ui/PeopleToggle";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import { TagChip } from "@/components/ui/TagChip";
import { toast } from "@/components/ui/Toaster";
import { useDishesIndexQuery } from "@/hooks/useDishes";
import { useGeneratePlanMutation, usePlansQuery } from "@/hooks/usePlans";
import { useTemplatesQuery } from "@/hooks/useTemplates";
import { ApiClientError } from "@/lib/api/fetcher";
import { LIMITS, TIMEFRAME_DAYS, type PlanTimeframe } from "@/lib/constants";
import { autoName, formatLocalCalendarDate } from "@/lib/domain/dates";
import { buildPlanSlotPreviews } from "@/lib/domain/plan-preview";
import { generatePlanSchema } from "@/lib/validation/plan";
import type { DishSearchResult, PlanSummaryDTO, TemplateDTO } from "@/types/api";

const TIMEFRAME_OPTIONS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;

const TIMEFRAME_HELPER: Record<PlanTimeframe, string> = {
  day: "1 day",
  week: "7 days",
  month: "30 days",
};

const emptySubscribe = () => () => {};

/**
 * Create & Generate Plan screen (`S9`, docs/01 §6, docs/04 §7.6, docs/07 #23 fixes).
 */
export function NewPlanView({
  initialTemplates,
  initialDishes,
  initialPlans,
}: {
  initialTemplates: TemplateDTO[];
  initialDishes: DishSearchResult[];
  initialPlans: PlanSummaryDTO[];
}) {
  const router = useRouter();
  const { data: templates = initialTemplates } = useTemplatesQuery(initialTemplates);
  const { data: dishes = initialDishes } = useDishesIndexQuery(initialDishes);
  const { data: plans = initialPlans } = usePlansQuery(initialPlans);
  const generatePlan = useGeneratePlanMutation();

  // Compute default local calendar YYYY-MM-DD strictly on client without SSR timezone drift (docs/03 §8).
  const clientToday = useSyncExternalStore(
    emptySubscribe,
    () => formatLocalCalendarDate(),
    () => "",
  );

  const defaultTemplateId = templates.find((t) => t.isDefault)?.id ?? templates[0]?.id ?? "";

  const [timeframe, setTimeframe] = useState<PlanTimeframe>("week");
  const [customStartDate, setCustomStartDate] = useState<string | null>(null);
  const [chosenTemplateId, setChosenTemplateId] = useState<string | null>(null);
  const [peopleCount, setPeopleCount] = useState<number>(() => plans[0]?.peopleCount ?? 1);
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<{
    startDate?: string;
    templateId?: string;
    name?: string;
  }>({});

  const startDate = customStartDate ?? clientToday;
  const templateId =
    chosenTemplateId && templates.some((t) => t.id === chosenTemplateId)
      ? chosenTemplateId
      : defaultTemplateId;

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) ?? null,
    [templates, templateId],
  );

  const poolCountsByTagId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of dishes) {
      for (const tagId of item.dish.tagIds) {
        counts.set(tagId, (counts.get(tagId) ?? 0) + 1);
      }
    }
    return counts;
  }, [dishes]);

  const slotPreviews = useMemo(() => {
    if (!selectedTemplate) return [];
    return buildPlanSlotPreviews(
      selectedTemplate.slots,
      poolCountsByTagId,
      TIMEFRAME_DAYS[timeframe],
    );
  }, [selectedTemplate, poolCountsByTagId, timeframe]);

  const hasDishes = dishes.length > 0;
  const hasTemplates = templates.length > 0;
  const atPlanLimit = plans.length >= LIMITS.PLANS_PER_USER_MAX;
  const isBlocked = !hasDishes || !hasTemplates || atPlanLimit || !startDate;

  const placeholderName = startDate ? autoName(timeframe, startDate) : "Week of 1 Dec";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBlocked || generatePlan.isPending) return;

    const candidate = {
      timeframe,
      startDate,
      templateId,
      peopleCount,
      name: name.trim().length > 0 ? name : null,
    };

    const parsed = generatePlanSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrs: { startDate?: string; templateId?: string; name?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "startDate" && !nextErrs.startDate) nextErrs.startDate = issue.message;
        if (key === "templateId" && !nextErrs.templateId) nextErrs.templateId = issue.message;
        if (key === "name" && !nextErrs.name) nextErrs.name = issue.message;
      }
      setErrors(nextErrs);
      toast.error("Check the highlighted fields and try again.");
      return;
    }

    setErrors({});
    try {
      const result = await generatePlan.mutateAsync(parsed.data);
      toast.success("Plan ready");
      router.push(`/plans/${result.plan.id}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        toast.error(err.message);
      } else {
        toast.error("Couldn't save. Your changes are still here — try again.");
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="New plan" backHref="/plans" backLabel="Back to plans" />

      {!hasDishes ? (
        <Banner
          tone="warning"
          title="Add a few dishes first"
          action={
            <Button variant="primary" size="sm" onClick={() => router.push("/dishes/new")}>
              Add dish
            </Button>
          }
        >
          Plans are built from your dishes.
        </Banner>
      ) : null}

      {!hasTemplates ? (
        <Banner
          tone="warning"
          title="Create a daily template"
          action={
            <Button variant="primary" size="sm" onClick={() => router.push("/templates/new")}>
              New template
            </Button>
          }
        >
          Say how many meals you eat each day and which tag each one uses.
        </Banner>
      ) : null}

      {atPlanLimit ? (
        <Banner tone="warning" title="Plan limit reached">
          You&apos;ve reached the limit of {LIMITS.PLANS_PER_USER_MAX} plans. Delete one to add
          another.
        </Banner>
      ) : null}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="mx-auto max-w-2xl space-y-5"
      >
        <Card className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-small font-bold text-eel">How long?</label>
            <SegmentedControl
              ariaLabel="Plan timeframe"
              options={TIMEFRAME_OPTIONS}
              value={timeframe}
              onChange={setTimeframe}
            />
            <p className="text-small font-semibold text-wolf">{TIMEFRAME_HELPER[timeframe]}</p>
          </div>

          <Input
            type="date"
            label="Start date"
            min="2000-01-01"
            max="2100-12-31"
            value={startDate}
            error={errors.startDate}
            disabled={generatePlan.isPending}
            onChange={(event) => {
              setCustomStartDate(event.target.value);
              if (errors.startDate) setErrors((prev) => ({ ...prev, startDate: undefined }));
            }}
          />
        </Card>

        <Card className="space-y-4">
          <Select
            label="Template"
            value={templateId}
            disabled={!hasTemplates || generatePlan.isPending}
            error={errors.templateId}
            onChange={(event) => {
              setChosenTemplateId(event.target.value);
              if (errors.templateId) setErrors((prev) => ({ ...prev, templateId: undefined }));
            }}
          >
            {templates.length === 0 ? (
              <option value="">No templates saved</option>
            ) : (
              templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                  {tpl.isDefault ? " (Default)" : ""}
                </option>
              ))
            )}
          </Select>

          {selectedTemplate ? (
            <div className="space-y-2.5 pt-1">
              <p className="text-small font-bold text-wolf">
                Recipe pool preview ({selectedTemplate.slots.length}{" "}
                {selectedTemplate.slots.length === 1 ? "slot" : "slots"} / day)
              </p>

              <ul className="space-y-2">
                {slotPreviews.map((preview, idx) => (
                  <li
                    key={`${preview.position}-${preview.tag.id}-${idx}`}
                    className="rounded-lg border-2 border-swan bg-polar px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <TagChip color={preview.tag.color} leadingDot>
                        {preview.tag.name}
                      </TagChip>
                      <span className="inline-flex items-center gap-1.5 text-small font-bold text-eel">
                        {preview.warning === null ? (
                          <CheckCircle2
                            aria-hidden="true"
                            className="size-4 text-leaf-ink"
                            strokeWidth={2.25}
                          />
                        ) : (
                          <AlertTriangle
                            aria-hidden="true"
                            className="size-4 text-sun-ink"
                            strokeWidth={2.25}
                          />
                        )}
                        <span className="tabular-nums">
                          {preview.poolSize} {preview.poolSize === 1 ? "dish" : "dishes"}
                        </span>
                      </span>
                    </div>

                    {preview.warning === "empty" ? (
                      <p className="mt-1.5 text-small font-semibold text-tomato-ink">
                        No dishes with this tag. These meals will stay empty.
                      </p>
                    ) : preview.warning === "repeats" ? (
                      <p className="mt-1.5 text-small font-semibold text-sun-ink">
                        Only one dish has the tag {preview.tag.name}, so it repeats.
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        <Card className="space-y-5">
          <div className="space-y-1.5">
            <label className="block text-small font-bold text-eel">People</label>
            <PeopleToggle
              value={peopleCount}
              onChange={setPeopleCount}
              ariaLabel="People eating this meal plan"
            />
          </div>

          <Input
            label="Plan name"
            labelSuffix="(optional)"
            maxLength={LIMITS.PLAN_NAME_MAX}
            placeholder={placeholderName}
            value={name}
            error={errors.name}
            disabled={generatePlan.isPending}
            onChange={(event) => {
              setName(event.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
          />
        </Card>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={generatePlan.isPending}
          disabled={isBlocked}
          leftIcon={<Sparkles aria-hidden="true" className="size-5" strokeWidth={2.25} />}
        >
          Generate plan
        </Button>
      </form>
    </div>
  );
}

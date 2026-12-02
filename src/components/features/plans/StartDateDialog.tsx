"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { useUpdatePlanMutation } from "@/hooks/usePlans";
import { ApiClientError } from "@/lib/api/fetcher";
import { endDate, formatDateRangeLabel } from "@/lib/domain/dates";
import { calendarDateSchema } from "@/lib/validation/common";

export interface StartDateDialogProps {
  planId: string;
  currentStartDate: string;
  numDays: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function StartDateFormBody({
  initialStartDate,
  numDays,
  isPending,
  onSave,
}: {
  initialStartDate: string;
  numDays: number;
  isPending: boolean;
  onSave: (startDate: string) => Promise<void>;
}) {
  const [startDate, setStartDate] = useState(initialStartDate);
  const [error, setError] = useState<string | undefined>();

  const parsedPreview = calendarDateSchema.safeParse(startDate);
  const previewRange = parsedPreview.success
    ? formatDateRangeLabel(parsedPreview.data, endDate(parsedPreview.data, numDays))
    : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = calendarDateSchema.safeParse(startDate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid YYYY-MM-DD date");
      return;
    }

    setError(undefined);
    await onSave(parsed.data);
  }

  return (
    <form
      id="start-date-plan-form"
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="space-y-3"
    >
      <Input
        type="date"
        label="Start date"
        min="2000-01-01"
        max="2100-12-31"
        value={startDate}
        error={error}
        disabled={isPending}
        onChange={(event) => {
          setStartDate(event.target.value);
          if (error) setError(undefined);
        }}
      />
      {previewRange ? (
        <p className="text-small font-bold text-wolf">
          Updated dates: <span className="text-eel">{previewRange}</span>
        </p>
      ) : null}
    </form>
  );
}

/**
 * Modal dialog for shifting a plan's local `YYYY-MM-DD` start date (`AC-EDIT-05`).
 */
export function StartDateDialog({
  planId,
  currentStartDate,
  numDays,
  open,
  onOpenChange,
}: StartDateDialogProps) {
  const updatePlan = useUpdatePlanMutation();

  async function handleSave(validatedDate: string) {
    try {
      await updatePlan.mutateAsync({ planId, startDate: validatedDate });
      onOpenChange(false);
      toast.success("Start date updated");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Couldn't save. Your changes are still here — try again.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Change start date"
      description="All planned dishes stay in the same day order."
      footer={
        <>
          <Button
            variant="secondary"
            disabled={updatePlan.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="start-date-plan-form"
            variant="primary"
            loading={updatePlan.isPending}
          >
            Save date
          </Button>
        </>
      }
    >
      {open ? (
        <StartDateFormBody
          key={`${planId}-${currentStartDate}`}
          initialStartDate={currentStartDate}
          numDays={numDays}
          isPending={updatePlan.isPending}
          onSave={handleSave}
        />
      ) : null}
    </Dialog>
  );
}

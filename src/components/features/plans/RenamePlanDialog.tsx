"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { useUpdatePlanMutation } from "@/hooks/usePlans";
import { ApiClientError } from "@/lib/api/fetcher";
import { LIMITS } from "@/lib/constants";
import { planNameSchema } from "@/lib/validation/plan";

export interface RenamePlanDialogProps {
  planId: string | null;
  currentName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function RenamePlanFormBody({
  planId,
  initialName,
  isPending,
  onSave,
}: {
  planId: string | null;
  initialName: string;
  isPending: boolean;
  onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | undefined>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!planId) return;

    const parsed = planNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a plan name");
      return;
    }

    setError(undefined);
    await onSave(parsed.data);
  }

  return (
    <form id="rename-plan-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
      <Input
        label="Plan name"
        required
        maxLength={LIMITS.PLAN_NAME_MAX}
        value={name}
        error={error}
        disabled={isPending}
        onChange={(event) => {
          setName(event.target.value);
          if (error) setError(undefined);
        }}
      />
    </form>
  );
}

/**
 * Modal dialog for renaming a meal plan (`PATCH /api/v1/plans/[id]`).
 */
export function RenamePlanDialog({
  planId,
  currentName,
  open,
  onOpenChange,
}: RenamePlanDialogProps) {
  const updatePlan = useUpdatePlanMutation();

  async function handleSave(validatedName: string) {
    if (!planId) return;
    try {
      await updatePlan.mutateAsync({ planId, name: validatedName });
      onOpenChange(false);
      toast.success("Plan renamed");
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
      title="Rename plan"
      description="Give this meal plan a clearer name."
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
            form="rename-plan-form"
            variant="primary"
            loading={updatePlan.isPending}
          >
            Save name
          </Button>
        </>
      }
    >
      {open ? (
        <RenamePlanFormBody
          key={`${planId ?? "none"}-${currentName}`}
          planId={planId}
          initialName={currentName}
          isPending={updatePlan.isPending}
          onSave={handleSave}
        />
      ) : null}
    </Dialog>
  );
}

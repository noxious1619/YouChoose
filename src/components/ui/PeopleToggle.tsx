"use client";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Stepper } from "@/components/ui/Stepper";
import { LIMITS } from "@/lib/constants";
import { cn } from "@/lib/utils/cn";

type PeopleBucket = "1" | "2" | "3" | "4+";

const PEOPLE_OPTIONS = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
  { value: "4+", label: "4+" },
] as const;

export interface PeopleToggleProps {
  value: number;
  onChange: (peopleCount: number) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Shared `1 · 2 · 3 · 4+` People selector revealing the `4–20` stepper when `4+` is active
 * (docs/04 §4.6; reused on New plan, Groceries, and Dish detail servings preview).
 */
export function PeopleToggle({
  value,
  onChange,
  ariaLabel = "People count",
  className,
}: PeopleToggleProps) {
  const clamped = Math.min(LIMITS.PEOPLE_MAX, Math.max(LIMITS.PEOPLE_MIN, Math.round(value)));
  const bucket: PeopleBucket =
    clamped === 1 ? "1" : clamped === 2 ? "2" : clamped === 3 ? "3" : "4+";

  function handleBucketChange(nextBucket: PeopleBucket) {
    if (nextBucket === "1") onChange(1);
    else if (nextBucket === "2") onChange(2);
    else if (nextBucket === "3") onChange(3);
    else onChange(clamped >= 4 ? clamped : 4);
  }

  return (
    <div className={cn("space-y-3", className)}>
      <SegmentedControl
        ariaLabel={ariaLabel}
        options={PEOPLE_OPTIONS}
        value={bucket}
        onChange={handleBucketChange}
      />
      {bucket === "4+" ? (
        <div className="flex items-center justify-between rounded-lg border-2 border-swan bg-polar px-4 py-2">
          <span className="text-small font-bold text-wolf">Exact people</span>
          <Stepper
            value={clamped}
            min={4}
            max={LIMITS.PEOPLE_MAX}
            onChange={onChange}
            suffix="people"
            decrementLabel="Fewer people"
            incrementLabel="More people"
          />
        </div>
      ) : null}
    </div>
  );
}

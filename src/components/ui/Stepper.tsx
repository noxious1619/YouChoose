"use client";

import { Minus, Plus } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/utils/cn";

export interface StepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (nextValue: number) => void;
  suffix?: string;
  decrementLabel?: string;
  incrementLabel?: string;
  className?: string;
}

/**
 * Tactile `[-]` value `[+]` integer stepper with 44 px icon buttons and tabular numbers (docs/04 §4.6).
 */
export function Stepper({
  value,
  min,
  max,
  onChange,
  suffix,
  decrementLabel = "Decrease",
  incrementLabel = "Increase",
  className,
}: StepperProps) {
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <IconButton
        label={decrementLabel}
        shape="circle"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </IconButton>

      <div className="min-w-16 text-center tabular-nums">
        <span className="text-h2 font-extrabold text-eel">{value}</span>
        {suffix ? <span className="ml-1.5 text-body font-bold text-wolf">{suffix}</span> : null}
      </div>

      <IconButton
        label={incrementLabel}
        shape="circle"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </IconButton>
    </div>
  );
}

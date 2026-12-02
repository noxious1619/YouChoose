import { TagChip } from "@/components/ui/TagChip";
import type { PlanTimeframe, TagColor } from "@/lib/constants";

const TIMEFRAME_META: Record<PlanTimeframe, { label: string; color: TagColor }> = {
  day: { label: "Day", color: "sun" },
  week: { label: "Week", color: "sky" },
  month: { label: "Month", color: "grape" },
};

/**
 * Tactile pill indicator for plan duration (Day = sun, Week = sky, Month = grape per docs/04 §5.7).
 */
export function PlanTimeframePill({ timeframe }: { timeframe: PlanTimeframe }) {
  const meta = TIMEFRAME_META[timeframe];
  return <TagChip color={meta.color}>{meta.label}</TagChip>;
}

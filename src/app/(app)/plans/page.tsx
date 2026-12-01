import { CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { APP_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Your plans · ${APP_NAME}`,
};

export default function PlansPlaceholderPage() {
  return (
    <div>
      <PageHeader title="Your plans" />
      <Card>
        <EmptyState
          hue="sky"
          icon={<CalendarDays aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title="Meal plans coming next"
          body="Schedule generation and editing arrive in Phase 6."
        />
      </Card>
    </div>
  );
}

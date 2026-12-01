import { UtensilsCrossed } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { APP_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Your dishes · ${APP_NAME}`,
};

export default function DishesPlaceholderPage() {
  return (
    <div>
      <PageHeader title="Your dishes" />
      <Card>
        <EmptyState
          hue="leaf"
          icon={<UtensilsCrossed aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title="Recipe dictionary coming next"
          body={`You're signed in to ${APP_NAME}. Your recipe dictionary arrives in Phase 5.`}
        />
      </Card>
    </div>
  );
}

import { ShoppingBasket } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { APP_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Groceries · ${APP_NAME}`,
};

export default function GroceriesPlaceholderPage() {
  return (
    <div>
      <PageHeader title="Groceries" />
      <Card>
        <EmptyState
          hue="teal"
          icon={<ShoppingBasket aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title="Groceries coming next"
          body="Per-plan grocery aggregation and scaling arrive in Phase 7."
        />
      </Card>
    </div>
  );
}

import { Tags } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { APP_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Tags · ${APP_NAME}`,
};

export default function TagsPlaceholderPage() {
  return (
    <div>
      <PageHeader title="Tags" />
      <Card>
        <EmptyState
          hue="sun"
          icon={<Tags aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title="Tags manager coming next"
          body="Built-in and custom tag management arrives in Phase 4."
        />
      </Card>
    </div>
  );
}

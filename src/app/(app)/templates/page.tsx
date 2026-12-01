import { LayoutTemplate } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/features/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { APP_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: `Templates · ${APP_NAME}`,
};

export default function TemplatesPlaceholderPage() {
  return (
    <div>
      <PageHeader title="Templates" />
      <Card>
        <EmptyState
          hue="sky"
          icon={<LayoutTemplate aria-hidden="true" className="size-10" strokeWidth={2.25} />}
          title="Templates coming next"
          body="Daily meal slot templates arrive in Phase 4."
        />
      </Card>
    </div>
  );
}

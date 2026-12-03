import { History } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader
        title="History"
        description="Approved grids for every brand. Only approved work is used as a reference for new plans."
      />
      <EmptyState
        icon={<History />}
        title="No approved grids yet"
        description="When a designer approves a grid, it is saved here with its direction and tile notes."
      />
    </>
  );
}

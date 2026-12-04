import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { HistoryList } from "@/features/memory/components/history-list";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader
        title="History"
        description="Approved grids for every brand. Only approved work is used as a reference for new plans."
      />
      <HistoryList />
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AiUsageCard } from "@/features/settings/components/ai-usage-card";
import { TeamAccessCard } from "@/features/settings/components/team-access-card";
import { isMainAdmin } from "@/server/auth/access";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Settings" };

async function AccountDetails() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-4">
      <Avatar name={user.name} image={user.image} className="size-11 text-sm" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-md font-medium text-ink">{user.name}</span>
          <Badge tone={user.role === "admin" ? "brand" : "neutral"}>
            {user.role === "admin" ? "Admin" : "Designer"}
          </Badge>
        </div>
        <span className="truncate text-base text-ink-muted">{user.email}</span>
      </div>
    </div>
  );
}

function AccountDetailsFallback() {
  return (
    <div className="flex items-center gap-4" aria-hidden>
      <Skeleton className="size-11 rounded-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3.5 w-56" />
      </div>
    </div>
  );
}

/** The approved list is admin-only, so it isn't rendered at all for designers. */
async function AdminSections() {
  const user = await requireUser();
  if (user.role !== "admin") return null;
  return <TeamAccessCard canManageAdmins={isMainAdmin(user.email)} />;
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Your account and app settings." />
      <div className="flex max-w-2xl flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardBody>
            <Suspense fallback={<AccountDetailsFallback />}>
              <AccountDetails />
            </Suspense>
          </CardBody>
        </Card>
        <AiUsageCard />
        <Suspense fallback={null}>
          <AdminSections />
        </Suspense>
      </div>
    </>
  );
}

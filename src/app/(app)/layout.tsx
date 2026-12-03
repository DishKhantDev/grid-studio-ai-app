import { Suspense } from "react";

import { AppNav } from "@/components/layout/app-nav";
import { Logo } from "@/components/layout/logo";
import { MobileNav } from "@/components/layout/mobile-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/server/auth/session";

/** Reads the session, so it streams in behind Suspense while the shell renders instantly. */
async function CurrentUserMenu() {
  const user = await requireUser();
  return <UserMenu name={user.name} email={user.email} image={user.image} role={user.role} />;
}

function UserMenuFallback() {
  return (
    <div className="flex items-center gap-3 p-2" aria-hidden>
      <Skeleton className="size-8 rounded-full" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-14" />
      </div>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  const userMenu = (
    <Suspense fallback={<UserMenuFallback />}>
      <CurrentUserMenu />
    </Suspense>
  );

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-surface px-3 py-2 text-base focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:focus-ring"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-62 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center px-5">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <AppNav />
        </div>
        <div className="border-t border-line p-3">{userMenu}</div>
      </aside>

      <MobileNav footer={userMenu} />

      <main id="main" className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

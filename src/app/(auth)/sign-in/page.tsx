import type { Metadata } from "next";
import { Suspense } from "react";

import { Logo } from "@/components/layout/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { env } from "@/env";
import { devLoginEnabled } from "@/server/auth/auth";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Logo className="self-center" />
        <div className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-3xl text-ink">Sign in</h1>
            <p className="text-base text-ink-muted">
              Use the Google account your admin approved for Grid Studio.
            </p>
          </div>
          {/* Reads the URL (return path, errors), so it renders at request time. */}
          <Suspense fallback={<Skeleton className="h-11 w-full" />}>
            <SignInForm googleEnabled={googleEnabled} devLoginEnabled={devLoginEnabled} />
          </Suspense>
        </div>
        <p className="text-center text-sm text-ink-subtle">Internal tool for the design team.</p>
      </div>
    </main>
  );
}

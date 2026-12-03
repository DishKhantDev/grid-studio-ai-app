"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { RouterProvider } from "react-aria-components";

import { ToastRegion } from "@/components/ui/toast";
import { createQueryClient } from "@/lib/api/query-client";

declare module "react-aria-components" {
  interface RouterConfig {
    routerOptions: NonNullable<Parameters<ReturnType<typeof useRouter>["push"]>[1]>;
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(() =>
    createQueryClient({
      // Runs when a request answers 401, never during render, so it reads the page it is on.
      onSignedOut: () =>
        router.replace(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`),
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      {/* Lets React Aria links and menu items navigate with the Next.js router. */}
      <RouterProvider navigate={router.push}>
        {children}
        <ToastRegion />
      </RouterProvider>
      {process.env.NODE_ENV === "development" && (
        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
      )}
    </QueryClientProvider>
  );
}

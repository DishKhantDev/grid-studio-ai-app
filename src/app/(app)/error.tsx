"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      tone="danger"
      icon={<TriangleAlert />}
      title="This page couldn't load"
      description="Something went wrong on our side. Try again, and if it keeps happening, tell your admin."
      action={
        <Button onPress={reset}>
          <RefreshCw aria-hidden />
          Try again
        </Button>
      }
    />
  );
}

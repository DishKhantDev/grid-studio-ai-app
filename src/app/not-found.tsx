import { FileQuestion } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <EmptyState
        className="w-full max-w-md border-none"
        icon={<FileQuestion />}
        title="Page not found"
        description="The page you're looking for doesn't exist or was moved."
        action={<ButtonLink href="/">Go to dashboard</ButtonLink>}
      />
    </main>
  );
}

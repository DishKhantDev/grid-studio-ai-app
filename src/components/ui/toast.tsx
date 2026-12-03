"use client";

import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import {
  Button as AriaButton,
  Text,
  UNSTABLE_Toast as AriaToast,
  UNSTABLE_ToastContent as AriaToastContent,
  UNSTABLE_ToastQueue as AriaToastQueue,
  UNSTABLE_ToastRegion as AriaToastRegion,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { focusRing } from "./utils";

/*
 * React Aria's toast API is still marked unstable, so it is wrapped here: the rest of the
 * app only uses `toast.success / error / info`, and any future API change stays in this file.
 */

type ToastTone = "success" | "error" | "info";
type ToastContent = { tone: ToastTone; title: string; description?: string };

const queue = new AriaToastQueue<ToastContent>({ maxVisibleToasts: 4 });

function show(tone: ToastTone, title: string, description?: string) {
  // Errors stay until dismissed, so they are not missed.
  return queue.add({ tone, title, description }, { timeout: tone === "error" ? undefined : 5000 });
}

export const toast = {
  success: (title: string, description?: string) => show("success", title, description),
  error: (title: string, description?: string) => show("error", title, description),
  info: (title: string, description?: string) => show("info", title, description),
};

const icons = {
  success: <CircleCheck className="size-4 text-success" aria-hidden />,
  error: <CircleAlert className="size-4 text-danger" aria-hidden />,
  info: <Info className="size-4 text-info" aria-hidden />,
} satisfies Record<ToastTone, React.ReactNode>;

export function ToastRegion() {
  return (
    <AriaToastRegion
      queue={queue}
      className="fixed right-4 bottom-4 z-60 flex w-[min(24rem,calc(100vw-2rem))] flex-col-reverse gap-2 outline-none"
    >
      {({ toast: item }) => (
        <AriaToast
          toast={item}
          className={cn(
            "flex items-start gap-3 rounded-lg border border-line bg-surface p-3.5 shadow-overlay",
            "data-entering:animate-pop-in data-exiting:animate-pop-out",
            focusRing,
          )}
        >
          <span className="mt-0.5">{icons[item.content.tone]}</span>
          <AriaToastContent className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Text slot="title" className="text-base font-medium text-ink">
              {item.content.title}
            </Text>
            {item.content.description && (
              <Text slot="description" className="text-sm text-ink-muted">
                {item.content.description}
              </Text>
            )}
          </AriaToastContent>
          <AriaButton
            slot="close"
            aria-label="Dismiss"
            className={cn(
              "-m-1 flex size-7 shrink-0 items-center justify-center rounded-md text-ink-subtle data-hovered:bg-surface-muted data-hovered:text-ink",
              focusRing,
            )}
          >
            <X className="size-4" aria-hidden />
          </AriaButton>
        </AriaToast>
      )}
    </AriaToastRegion>
  );
}

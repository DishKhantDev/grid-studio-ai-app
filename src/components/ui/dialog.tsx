"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  type DialogProps,
  Heading,
  Modal,
  ModalOverlay,
  type ModalOverlayProps,
} from "react-aria-components";

import { cn } from "@/lib/cn";

import { Button } from "./button";
import { focusRing } from "./utils";

type ModalSize = "sm" | "md" | "lg";
const sizes: Record<ModalSize, string> = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" };

export function DialogModal({
  size = "md",
  className,
  children,
  ...props
}: ModalOverlayProps & { size?: ModalSize; children: ReactNode }) {
  return (
    <ModalOverlay
      {...props}
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4",
        "data-entering:animate-fade-in data-exiting:animate-fade-out",
      )}
    >
      <Modal
        className={cn(
          "max-h-[calc(100dvh-2rem)] w-full overflow-hidden rounded-xl border border-line bg-surface shadow-overlay",
          "data-entering:animate-pop-in",
          sizes[size],
          typeof className === "string" ? className : undefined,
        )}
      >
        {children}
      </Modal>
    </ModalOverlay>
  );
}

export function Dialog({ className, ...props }: DialogProps) {
  return (
    <AriaDialog
      {...props}
      className={cn("flex max-h-[inherit] flex-col outline-none", className)}
    />
  );
}

export function DialogHeader({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
      <div className="flex flex-col gap-1">
        <Heading slot="title" className="text-lg font-semibold text-ink">
          {title}
        </Heading>
        {description && <p className="text-base text-ink-muted">{description}</p>}
      </div>
      <AriaButton
        slot="close"
        aria-label="Close"
        className={cn(
          "-mt-1 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-md text-ink-subtle",
          "data-hovered:bg-surface-muted data-hovered:text-ink",
          focusRing,
        )}
      >
        <X className="size-4" aria-hidden />
      </AriaButton>
    </div>
  );
}

export function DialogBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("overflow-y-auto px-6 py-2", className)}>{children}</div>;
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">
      {children}
    </div>
  );
}

type ConfirmDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  isPending?: boolean;
  /** Use for actions that delete or cannot be undone. */
  destructive?: boolean;
};

/** Asks before an important or destructive action. Focus starts on Cancel. */
export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  isPending,
  destructive = false,
}: ConfirmDialogProps) {
  return (
    <DialogModal size="sm" isOpen={isOpen} onOpenChange={onOpenChange} isDismissable={!isPending}>
      <Dialog role="alertdialog">
        {({ close }) => (
          <>
            <DialogHeader title={title} />
            <DialogBody>
              <div className="text-base text-ink-muted">{description}</div>
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" onPress={close} isDisabled={isPending} autoFocus>
                Cancel
              </Button>
              <Button
                variant={destructive ? "danger" : "primary"}
                onPress={onConfirm}
                isPending={isPending}
              >
                {confirmLabel}
              </Button>
            </DialogFooter>
          </>
        )}
      </Dialog>
    </DialogModal>
  );
}

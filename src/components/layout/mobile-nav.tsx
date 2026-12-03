"use client";

import { Menu as MenuIcon, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button as AriaButton, Dialog, Modal, ModalOverlay } from "react-aria-components";

import { focusRing } from "@/components/ui/utils";
import { cn } from "@/lib/cn";

import { AppNav } from "./app-nav";
import { Logo } from "./logo";

/** Below the large breakpoint the sidebar becomes a top bar with a slide-over menu. */
export function MobileNav({ footer }: { footer: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const iconButton = cn(
    "flex size-9 items-center justify-center rounded-md text-ink-muted data-hovered:bg-surface-muted data-hovered:text-ink",
    focusRing,
  );

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur lg:hidden">
      <Logo />
      <AriaButton aria-label="Open menu" className={iconButton} onPress={() => setOpen(true)}>
        <MenuIcon className="size-5" aria-hidden />
      </AriaButton>
      <ModalOverlay
        isOpen={isOpen}
        onOpenChange={setOpen}
        isDismissable
        className="fixed inset-0 z-50 bg-ink/30 data-entering:animate-fade-in data-exiting:animate-fade-out"
      >
        <Modal className="fixed inset-y-0 left-0 w-[min(18rem,85vw)] border-r border-line bg-surface shadow-overlay data-entering:animate-pop-in">
          <Dialog aria-label="Menu" className="flex h-full flex-col outline-none">
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <Logo />
              <AriaButton aria-label="Close menu" slot="close" className={iconButton}>
                <X className="size-5" aria-hidden />
              </AriaButton>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <AppNav onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-line p-3">{footer}</div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </header>
  );
}

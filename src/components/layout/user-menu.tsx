"use client";

import { ChevronsUpDown, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button as AriaButton } from "react-aria-components";

import { Avatar } from "@/components/ui/avatar";
import { Menu, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { toast } from "@/components/ui/toast";
import { focusRing } from "@/components/ui/utils";
import type { UserRole } from "@/domain/constants";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";

type UserMenuProps = { name: string; email: string; image: string | null; role: UserRole };

export function UserMenu({ name, email, image, role }: UserMenuProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    const { error } = await authClient.signOut();
    if (error) {
      setSigningOut(false);
      toast.error("Couldn't sign out", "Please try again.");
      return;
    }
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <MenuTrigger>
      {/* The name comes from the visible text, so people using voice control can say what they see. */}
      <AriaButton
        isDisabled={signingOut}
        className={cn(
          "flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors data-hovered:bg-surface-muted data-pressed:bg-surface-sunken",
          focusRing,
        )}
      >
        <Avatar name={name} image={image} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-medium text-ink">
            <span className="sr-only">Account: </span>
            {name}
          </span>
          <span className="truncate text-xs text-ink-subtle">
            {role === "admin" ? "Admin" : "Designer"}
          </span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-ink-subtle" aria-hidden />
      </AriaButton>
      <Menu placement="top start" aria-label="Account">
        <MenuItem id="email" isDisabled textValue={email}>
          {email}
        </MenuItem>
        <MenuItem id="sign-out" icon={<LogOut aria-hidden />} onAction={signOut}>
          Sign out
        </MenuItem>
      </Menu>
    </MenuTrigger>
  );
}

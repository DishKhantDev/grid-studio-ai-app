"use client";

import { RefreshCw, ShieldCheck, ShieldOff, Trash2, UserPlus, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Form } from "react-aria-components";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { allowedEmailInputSchema, type AllowedEmailItem } from "@/domain/settings";
import { ApiClientError } from "@/lib/api/client";

import {
  useAddAllowedEmail,
  useAllowedEmails,
  useRemoveAllowedEmail,
  useSetAllowedEmailRole,
} from "../api";

const addedOn = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/**
 * Admin only: the Gmail addresses allowed to sign in. Only the main admin
 * (`canManageAdmins`) can give or remove admin access.
 */
export function TeamAccessCard({ canManageAdmins }: { canManageAdmins: boolean }) {
  const { data, isPending, isError, refetch, isRefetching } = useAllowedEmails({ enabled: true });
  const remove = useRemoveAllowedEmail();
  const [removing, setRemoving] = useState<string | null>(null);
  const setRole = useSetAllowedEmailRole();
  const [changing, setChanging] = useState<AllowedEmailItem | null>(null);
  const makingAdmin = changing?.role === "designer";

  async function onChangeRole() {
    if (!changing) return;
    const role = makingAdmin ? "admin" : "designer";
    try {
      await setRole.mutateAsync({ email: changing.email, role });
      toast.success(
        makingAdmin ? "Admin access given" : "Admin access removed",
        `${changing.email} is now ${makingAdmin ? "an admin" : "a designer"}.`,
      );
      setChanging(null);
    } catch (error) {
      toast.error("Access couldn't be changed", error instanceof Error ? error.message : undefined);
    }
  }

  async function onRemove() {
    if (!removing) return;
    try {
      await remove.mutateAsync(removing);
      toast.success("Access removed", `${removing} can no longer sign in.`);
      setRemoving(null);
    } catch (error) {
      toast.error("Access couldn't be removed", error instanceof Error ? error.message : undefined);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-1">
          <CardTitle>Team access</CardTitle>
          <p className="text-sm text-ink-muted">
            Only these emails can sign in. The main admin can always sign in.
          </p>
        </div>
      </CardHeader>
      <CardBody className="flex flex-col gap-5">
        <AddEmailForm canManageAdmins={canManageAdmins} />

        {isPending ? (
          <div className="flex flex-col gap-2" role="status" aria-label="Loading team access">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base text-danger">The list couldn&rsquo;t load.</p>
            <Button size="sm" onPress={() => refetch()} isPending={isRefetching}>
              <RefreshCw aria-hidden />
              Try again
            </Button>
          </div>
        ) : data.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title="No one added yet"
            description="Add the Gmail address of each person who should sign in."
          />
        ) : (
          <ul
            className="flex flex-col divide-y divide-line rounded-md border border-line"
            aria-label="People with access"
          >
            {data.map((item) => (
              <li key={item.email} className="flex items-center gap-3 px-4 py-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="max-w-full truncate text-base text-ink" title={item.email}>
                      {item.email}
                    </span>
                    {item.role === "admin" && <Badge tone="brand">Admin</Badge>}
                  </span>
                  <span className="truncate text-sm text-ink-subtle">
                    {item.hasSignedIn ? item.name : "Hasn't signed in yet"} · Added{" "}
                    {addedOn.format(new Date(item.addedAt))}
                  </span>
                </div>
                {canManageAdmins && (
                  <Tooltip content={item.role === "admin" ? "Remove admin access" : "Make admin"}>
                    <Button
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={
                        item.role === "admin"
                          ? `Remove admin access from ${item.email}`
                          : `Make ${item.email} an admin`
                      }
                      onPress={() => setChanging(item)}
                    >
                      {item.role === "admin" ? (
                        <ShieldOff aria-hidden />
                      ) : (
                        <ShieldCheck aria-hidden />
                      )}
                    </Button>
                  </Tooltip>
                )}
                {(canManageAdmins || item.role !== "admin") && (
                  <Tooltip content="Remove">
                    <Button
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={`Remove ${item.email}`}
                      onPress={() => setRemoving(item.email)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </Tooltip>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardBody>

      <ConfirmDialog
        isOpen={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing ?? "this person"}?`}
        description="They won't be able to sign in, and they're signed out within 5 minutes. Brands and grids they worked on stay as they are."
        confirmLabel="Remove"
        destructive
        onConfirm={onRemove}
        isPending={remove.isPending}
      />
      <ConfirmDialog
        isOpen={changing !== null}
        onOpenChange={(open) => !open && setChanging(null)}
        title={makingAdmin ? "Give admin access?" : "Remove admin access?"}
        description={
          makingAdmin
            ? `${changing?.email} can manage who signs in, change AI settings and permanently delete brands and files. This applies within 5 minutes.`
            : `${changing?.email ?? "This person"} stays signed in as a designer. This applies within 5 minutes.`
        }
        confirmLabel={makingAdmin ? "Make admin" : "Remove admin access"}
        destructive={!makingAdmin}
        onConfirm={onChangeRole}
        isPending={setRole.isPending}
      />
    </Card>
  );
}

function AddEmailForm({ canManageAdmins }: { canManageAdmins: boolean }) {
  const add = useAddAllowedEmail();
  const [email, setEmail] = useState("");
  const [asAdmin, setAsAdmin] = useState(false);
  const [error, setError] = useState<string>();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = allowedEmailInputSchema.safeParse({
      email,
      role: asAdmin ? "admin" : "designer",
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    try {
      await add.mutateAsync(parsed.data);
      toast.success(
        asAdmin ? "Admin added" : "Designer added",
        `${parsed.data.email} can now sign in with Google.`,
      );
      setEmail("");
      setAsAdmin(false);
    } catch (cause) {
      if (cause instanceof ApiClientError && cause.fields?.email) {
        setError(cause.fields.email[0]);
        return;
      }
      toast.error("Email couldn't be added", cause instanceof Error ? cause.message : undefined);
    }
  }

  return (
    <Form onSubmit={onSubmit} className="flex flex-wrap items-start gap-3">
      <TextField
        label="Email"
        type="email"
        autoComplete="off"
        placeholder="name@gmail.com"
        value={email}
        onChange={(value) => {
          setEmail(value);
          setError(undefined);
        }}
        isInvalid={Boolean(error)}
        errorMessage={error}
        className="min-w-0 flex-1 basis-64"
      />
      {/* Line the button up with the input, below the label. */}
      <Button type="submit" variant="primary" isPending={add.isPending} className="mt-6">
        <UserPlus aria-hidden />
        Add
      </Button>
      {canManageAdmins && (
        <Checkbox isSelected={asAdmin} onChange={setAsAdmin} className="w-full">
          Give admin access
        </Checkbox>
      )}
    </Form>
  );
}

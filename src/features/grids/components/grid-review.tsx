"use client";

import { CircleCheck, Clock, MessageSquareWarning, Pencil, Send, Undo2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import {
  ConfirmDialog,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogModal,
} from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { toast } from "@/components/ui/toast";
import {
  SEND_BACK_REASON_LABELS,
  SEND_BACK_REASONS,
  type SendBackReason,
} from "@/domain/constants";
import type { GridStatusAction } from "@/domain/grid-editor";
import { formatDay, formatMonth, type GridDetail } from "@/domain/grids";

import { useGridStatus } from "../api";

type Dialogs = "submit" | "approve" | "send_back" | "reopen" | null;

/** Where the grid is in review (Q9, Q16, Q18), and the one next step for it. */
export function GridReview({ grid }: { grid: GridDetail }) {
  const status = useGridStatus(grid.id);
  const [open, setOpen] = useState<Dialogs>(null);
  const approved = grid.versions.find((version) => version.status === "approved");
  const inReview = grid.versions.find((version) => version.status === "in_review");

  async function act(action: GridStatusAction, success: string) {
    try {
      await status.mutateAsync(action);
      setOpen(null);
      toast.success(success);
    } catch (error) {
      toast.error("That didn't work", error instanceof Error ? error.message : undefined);
    }
  }

  return (
    <>
      {grid.status === "in_review" && (
        <ReviewNote
          tone="info"
          icon={<Clock aria-hidden />}
          title={`In review${inReview ? `: ${inReview.name}` : ""}`}
          detail="Posts can't be changed while the grid is in review. Approve it, or send it back with notes."
          actions={
            <>
              <Button onPress={() => setOpen("send_back")}>
                <Undo2 aria-hidden />
                Send back
              </Button>
              <Button variant="primary" onPress={() => setOpen("approve")}>
                <CircleCheck aria-hidden />
                Approve
              </Button>
            </>
          }
        />
      )}
      {grid.status === "approved" && (
        <ReviewNote
          tone="success"
          icon={<CircleCheck aria-hidden />}
          title={approved ? `Approved: ${approved.name}` : "Approved"}
          detail={
            approved?.approvedAt
              ? `Approved by ${approved.approvedByName ?? "a former designer"} on ${formatDay(approved.approvedAt)}.`
              : "This grid is approved."
          }
          actions={
            <Button onPress={() => setOpen("reopen")}>
              <Pencil aria-hidden />
              Edit grid
            </Button>
          }
        />
      )}
      {grid.status === "draft" && grid.lastSendBack && (
        <ReviewNote
          tone="warning"
          icon={<MessageSquareWarning aria-hidden />}
          title={`Sent back by ${grid.lastSendBack.authorName ?? "a former designer"} on ${formatDay(grid.lastSendBack.createdAt)}`}
          detail={
            <span className="flex flex-col gap-2">
              {grid.lastSendBack.reasons.length > 0 && (
                <span className="flex flex-wrap gap-1.5">
                  {grid.lastSendBack.reasons.map((reason) => (
                    <Badge key={reason} tone="warning">
                      {SEND_BACK_REASON_LABELS[reason]}
                    </Badge>
                  ))}
                </span>
              )}
              {grid.lastSendBack.note && (
                <span className="whitespace-pre-line">{grid.lastSendBack.note}</span>
              )}
            </span>
          }
        />
      )}

      <ConfirmDialog
        isOpen={open === "approve"}
        onOpenChange={(isOpen) => setOpen(isOpen ? "approve" : null)}
        title="Approve this grid?"
        description={`It becomes the approved grid for ${formatMonth(grid.periodStart.slice(0, 7))}, and you're recorded as the approver.${approved ? " The earlier approved version is kept in history." : ""}`}
        confirmLabel="Approve"
        isPending={status.isPending}
        onConfirm={() => void act({ action: "approve" }, "Grid approved")}
      />
      {open === "send_back" && (
        <SendBackDialog
          onOpenChange={(isOpen) => setOpen(isOpen ? "send_back" : null)}
          isPending={status.isPending}
          onSubmit={(reasons, note) =>
            void act({ action: "send_back", reasons, note }, "Sent back to draft")
          }
        />
      )}
      <ConfirmDialog
        isOpen={open === "reopen"}
        onOpenChange={(isOpen) => setOpen(isOpen ? "reopen" : null)}
        title="Edit the approved grid?"
        description="A new draft starts from the approved posts. The approved version stays in Versions until a new one is approved."
        confirmLabel="Start a new draft"
        isPending={status.isPending}
        onConfirm={() => void act({ action: "reopen" }, "New draft started")}
      />
    </>
  );
}

/** The draft's main action, shown in the editor's header. */
export function SendForReviewButton({ grid }: { grid: GridDetail }) {
  const [open, setOpen] = useState(false);
  const status = useGridStatus(grid.id);
  const nextNumber = (grid.versions[0]?.versionNumber ?? 0) + 1;
  return (
    <>
      <Button variant="primary" onPress={() => setOpen(true)}>
        <Send aria-hidden />
        Send for review
      </Button>
      {open && (
        <SubmitDialog
          onOpenChange={setOpen}
          defaultName={`Version ${nextNumber}`}
          isPending={status.isPending}
          onSubmit={(name) =>
            status.mutate(
              { action: "submit", name },
              {
                onSuccess: () => {
                  setOpen(false);
                  toast.success("Sent for review");
                },
                onError: (error) => toast.error("Couldn't send for review", error.message),
              },
            )
          }
        />
      )}
    </>
  );
}

const NOTE_TONES = {
  info: "bg-info-soft [&>svg]:text-info",
  success: "bg-success-soft [&>svg]:text-success",
  warning: "bg-warning-soft [&>svg]:text-warning",
} as const;

function ReviewNote({
  tone,
  icon,
  title,
  detail,
  actions,
}: {
  tone: keyof typeof NOTE_TONES;
  icon: ReactNode;
  title: string;
  detail: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div
      role="status"
      className={`flex flex-wrap items-start gap-3 rounded-md px-4 py-3 ${NOTE_TONES[tone]} [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0`}
    >
      {icon}
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
        <p className="text-base font-medium break-words text-ink">{title}</p>
        <div className="text-sm text-ink-muted">{detail}</div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

function SubmitDialog({
  onOpenChange,
  defaultName,
  isPending,
  onSubmit,
}: {
  onOpenChange: (isOpen: boolean) => void;
  defaultName: string;
  isPending: boolean;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(defaultName);
  const trimmed = name.trim();
  return (
    <DialogModal size="sm" isOpen onOpenChange={onOpenChange} isDismissable={!isPending}>
      <Dialog>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (trimmed) onSubmit(trimmed);
          }}
        >
          <DialogHeader
            title="Send for review?"
            description="The posts are saved as a version, and the grid can't be changed while it's in review."
          />
          <DialogBody>
            <TextField
              label="Version name"
              value={name}
              onChange={setName}
              maxLength={60}
              isRequired
              autoFocus
              isInvalid={!trimmed}
              errorMessage={!trimmed ? "Enter a name." : undefined}
            />
          </DialogBody>
          <DialogFooter>
            <Button onPress={() => onOpenChange(false)} isDisabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isPending={isPending} isDisabled={!trimmed}>
              Send for review
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </DialogModal>
  );
}

function SendBackDialog({
  onOpenChange,
  isPending,
  onSubmit,
}: {
  onOpenChange: (isOpen: boolean) => void;
  isPending: boolean;
  onSubmit: (reasons: SendBackReason[], note: string | null) => void;
}) {
  const [reasons, setReasons] = useState<SendBackReason[]>([]);
  const [note, setNote] = useState("");
  return (
    <DialogModal isOpen onOpenChange={onOpenChange} isDismissable={!isPending}>
      <Dialog>
        <DialogHeader
          title="Send back to draft?"
          description="Say what needs to change. The designer sees this on the grid."
        />
        <DialogBody className="flex flex-col gap-5">
          <CheckboxGroup
            label="Reasons"
            value={reasons}
            onChange={(values) => setReasons(values as SendBackReason[])}
            description="Optional. Pick any that apply."
          >
            {SEND_BACK_REASONS.map((reason) => (
              <Checkbox key={reason} value={reason}>
                {SEND_BACK_REASON_LABELS[reason]}
              </Checkbox>
            ))}
          </CheckboxGroup>
          <TextField
            label="Note"
            value={note}
            onChange={setNote}
            maxLength={600}
            multiline
            rows={4}
            optional
          />
        </DialogBody>
        <DialogFooter>
          <Button onPress={() => onOpenChange(false)} isDisabled={isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            isPending={isPending}
            onPress={() => onSubmit(reasons, note.trim() || null)}
          >
            Send back
          </Button>
        </DialogFooter>
      </Dialog>
    </DialogModal>
  );
}

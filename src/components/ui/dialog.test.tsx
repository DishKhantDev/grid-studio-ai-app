import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "./dialog";

function renderDialog(overrides: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const props = {
    isOpen: true,
    onOpenChange: vi.fn(),
    onConfirm: vi.fn(),
    title: "Delete brand?",
    description: "This removes the brand and its assets.",
    confirmLabel: "Delete brand",
    destructive: true,
    ...overrides,
  };
  render(<ConfirmDialog {...props} />);
  return props;
}

describe("ConfirmDialog", () => {
  it("is announced as an alert dialog with its title", () => {
    renderDialog();
    expect(screen.getByRole("alertdialog", { name: "Delete brand?" })).toBeInTheDocument();
  });

  it("starts focus on Cancel so Enter never confirms by accident", () => {
    renderDialog();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("calls onConfirm from the confirm button", async () => {
    const props = renderDialog();
    await userEvent.click(screen.getByRole("button", { name: "Delete brand" }));
    expect(props.onConfirm).toHaveBeenCalledOnce();
  });

  it("closes on Cancel without confirming", async () => {
    const props = renderDialog();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it("blocks a second confirm while the action is pending", async () => {
    const props = renderDialog({ isPending: true });
    await userEvent.click(screen.getByRole("button", { name: /Delete brand/ }));
    expect(props.onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});

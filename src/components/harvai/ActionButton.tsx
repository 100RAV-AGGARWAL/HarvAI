import { useState, type MouseEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { waitForProcessing } from "@/lib/harvai/logic";

interface ActionButtonProps extends Omit<ButtonProps, "onClick"> {
  onAction: () => unknown | Promise<unknown>;
  pendingLabel?: string;
  delay?: number;
}

/** Button for mutations that would normally make a backend round trip. */
export function ActionButton({
  onAction,
  pendingLabel = "Processing...",
  delay = 450,
  disabled,
  children,
  ...props
}: ActionButtonProps) {
  const [busy, setBusy] = useState(false);

  const run = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await waitForProcessing(delay);
      await onAction();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button {...props} disabled={disabled || busy} onClick={(event) => void run(event)}>
      {busy && <Loader2 className="size-4 animate-spin" />}
      {busy ? pendingLabel : children}
    </Button>
  );
}

"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cancelUserDeletion, formatDeletionDate, startUserDeletion } from "@/lib/account-deletion";

/** Admin: start the same 30-day process for a user, with a reason, or cancel it (V2 Phase 7, D-8). */
export function AdminDeleteUserDialog({
  userId,
  name,
  scheduledFor,
  open,
  onOpenChange,
  onChanged,
}: {
  userId: string;
  name: string;
  scheduledFor: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: (scheduledFor: string | null) => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      if (scheduledFor) {
        await cancelUserDeletion(userId);
        toast.success("The account will be kept.");
        onChanged(null);
      } else {
        const date = await startUserDeletion(userId, reason.trim());
        toast.success(`The account will be deleted on ${formatDeletionDate(date)}.`);
        onChanged(date);
      }
      setReason("");
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{scheduledFor ? `Keep ${name}'s account?` : `Delete ${name}'s account?`}</DialogTitle>
          <DialogDescription>
            {scheduledFor
              ? `It is due to be deleted on ${formatDeletionDate(scheduledFor)}. Keeping it brings their listings back as they were.`
              : "They are signed out and their listings are hidden now. After 30 days their personal details are deleted for good. They are emailed, and can keep the account until then by signing in."}
          </DialogDescription>
        </DialogHeader>
        {!scheduledFor && (
          <div className="space-y-1">
            <Label htmlFor="deletion-reason">Reason</Label>
            <Textarea id="deletion-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="For example: asked support by email" />
          </div>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            className={scheduledFor ? "bg-[#93C01F] text-white hover:bg-[#82ab1b]" : "bg-red-600 text-white hover:bg-red-700"}
            onClick={() => void submit()}
            disabled={busy || (!scheduledFor && reason.trim().length < 5)}
          >
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {scheduledFor ? "Keep account" : "Delete account"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

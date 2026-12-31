"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Trash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/auth-context";
import {
  AccountDeletionError,
  confirmDeletion,
  formatDeletionDate,
  getAccountDeletion,
  sendDeletionCode,
  type AccountDeletionOverview,
} from "@/lib/account-deletion";
import { endCookieSession } from "@/lib/client-auth";
import { organizationPath } from "@/lib/workspace";

/**
 * Settings: close my account (V2 Phase 7, PRD §4.1). Says what will happen, names anything in
 * the way, then confirms with an emailed code. Hidden while the feature is off, and for staff.
 */
export function DeleteAccountCard() {
  const { user } = useAuth();
  const enabled = user?.features.account_deletion === true;
  const [open, setOpen] = useState(false);
  const [overview, setOverview] = useState<AccountDeletionOverview | null>(null);
  const [step, setStep] = useState<"explain" | "code">("explain");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setOverview(await getAccountDeletion());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't load this. Please try again.");
    }
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

  if (!enabled || user?.role === "admin" || user?.role === "listing_agent") return null;

  const start = () => {
    setOpen(true);
    setStep("explain");
    setCode("");
    setOverview(null);
    void load();
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      if (caught instanceof AccountDeletionError) {
        if (caught.retryAfter) setWait(caught.retryAfter);
        // Someone joined their organization while this was open.
        if (caught.blockers.length > 0) {
          setStep("explain");
          void load();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const { retry_after } = await sendDeletionCode();
      setWait(retry_after ?? 60);
      setCode("");
      setStep("code");
    });

  const confirm = () =>
    run(async () => {
      const scheduledFor = await confirmDeletion(code);
      // Every session was ended on the server. Leave with a full page load, before any
      // background request can be told "your session has expired".
      localStorage.removeItem("authToken");
      localStorage.removeItem("userRole");
      await endCookieSession();
      window.location.replace(`/auth/deletion-scheduled?on=${encodeURIComponent(scheduledFor)}`);
    });

  const blocked = (overview?.blockers.length ?? 0) > 0;
  const date = formatDeletionDate(overview?.scheduled_for);

  return (
    <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">Delete account</h3>
        <p className="mt-1 text-sm text-gray-500">You will have 30 days to change your mind before anything is deleted for good.</p>
      </div>
      <Button variant="outline" onClick={start} className="shrink-0 gap-2">
        Delete account <Trash className="h-4 w-4" aria-hidden="true" />
      </Button>

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{blocked ? "Hand over your organization first" : step === "code" ? "Check your email" : "Delete your account?"}</DialogTitle>
            <DialogDescription>
              {blocked
                ? "Other people are in these organizations, so they need a new primary owner before you can leave."
                : step === "code"
                  ? `We sent a 6-digit code to ${user?.email}.`
                  : "Here is exactly what will happen."}
            </DialogDescription>
          </DialogHeader>

          {!overview && !error && (
            <div role="status" className="flex h-24 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#93C01F]" aria-hidden="true" />
              <span className="sr-only">Loading</span>
            </div>
          )}

          {overview && blocked && (
            <ul className="space-y-2">
              {overview.blockers.map((blocker) => (
                <li key={blocker.slug} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span className="font-medium text-gray-900">{blocker.name}</span>
                  {blocker.status === "suspended" ? (
                    <span className="text-gray-500">Suspended: contact support</span>
                  ) : (
                    <Link href={organizationPath(blocker.slug, "members")} className="font-medium text-[#5F8B0A] hover:underline">
                      Go to members
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}

          {overview && !blocked && step === "explain" && (
            <div className="space-y-3 text-sm text-gray-700">
              <div>
                <p className="font-semibold text-gray-900">Straight away</p>
                <ul className="ml-4 list-disc space-y-1">
                  <li>You are signed out on every device.</li>
                  {overview.published_listings > 0 && (
                    <li>
                      {overview.published_listings === 1 ? "Your published listing is" : `Your ${overview.published_listings} published listings are`} hidden.
                    </li>
                  )}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-gray-900">On {date}</p>
                <ul className="ml-4 list-disc space-y-1">
                  <li>Your name, email, phone number and photo are deleted for good.</li>
                  {overview.listings > 0 && <li>{overview.listings === 1 ? "Your listing is" : `All ${overview.listings} of your listings are`} removed, with photos and contact details.</li>}
                  <li>Reviews you wrote stay, shown as &ldquo;Deleted user&rdquo;.</li>
                  {overview.has_paid_plan && <li>Your paid plan ends.</li>}
                </ul>
              </div>
              <p>Until then, sign in and choose &ldquo;Keep my account&rdquo; to get everything back.</p>
            </div>
          )}

          {overview && !blocked && step === "code" && (
            <form
              id="delete-account-form"
              onSubmit={(event) => {
                event.preventDefault();
                void confirm();
              }}
              className="space-y-2"
            >
              <Label htmlFor="deletion-code">6-digit code</Label>
              <Input
                id="deletion-code"
                ref={codeRef}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                aria-describedby={error ? "deletion-error" : undefined}
              />
              <Button type="button" variant="link" className="h-auto px-0 text-[#5F8B0A]" disabled={busy || wait > 0} onClick={() => void sendCode()}>
                {wait > 0 ? `Send another code in ${wait}s` : "Send another code"}
              </Button>
            </form>
          )}

          {error && (
            <p id="deletion-error" role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              {blocked ? "Close" : "Keep my account"}
            </Button>
            {!overview && error && (
              <Button type="button" onClick={() => void load()}>
                Try again
              </Button>
            )}
            {overview && !blocked && step === "explain" && (
              <Button type="button" className="bg-red-600 text-white hover:bg-red-700" onClick={() => void sendCode()} disabled={busy || wait > 0}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {wait > 0 ? `Try again in ${wait}s` : "Email me a code"}
              </Button>
            )}
            {overview && !blocked && step === "code" && (
              <Button type="submit" form="delete-account-form" className="bg-red-600 text-white hover:bg-red-700" disabled={busy || code.length !== 6}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                Delete my account
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { forgetKeepOffer, formatDeletionDate, keepAccount, takeKeepOffer, type KeepOffer } from "@/lib/account-deletion";

/**
 * Where a correct sign-in lands while the account is due to be deleted (V2 Phase 7, D-4).
 * Nothing is restored until the person chooses to keep it.
 */
export default function KeepAccountPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [offer, setOffer] = useState<KeepOffer | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Read after mount: the offer is in this tab's storage or the address fragment, neither of
    // which the server can see.
    const timer = setTimeout(() => setOffer(takeKeepOffer()), 0);
    return () => clearTimeout(timer);
  }, []);

  const keep = async () => {
    if (!offer) return;
    setSaving(true);
    setError("");
    try {
      const token = await keepAccount(offer.restoreToken);
      forgetKeepOffer();
      await login(token);
      router.replace("/dashboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't keep your account. Please try again.");
      setSaving(false);
    }
  };

  if (offer === undefined) {
    return (
      <div role="status" className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#93C01F]" aria-hidden="true" />
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-24">
      <div className="w-full max-w-md rounded-2xl border bg-white p-6 text-center shadow-sm">
        {offer ? (
          <>
            <h1 className="text-xl font-semibold text-gray-900">Do you want to keep your account?</h1>
            <p className="mt-2 text-sm text-gray-600">
              It is due to be deleted on <strong>{formatDeletionDate(offer.scheduledFor)}</strong>. If you keep it, everything comes back as it was.
            </p>
            {error && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}{" "}
                <Link href="/auth/login" className="font-medium underline">
                  Sign in again
                </Link>
              </p>
            )}
            <Button className="mt-6 w-full bg-[#93C01F] text-white hover:bg-[#82ab1b]" onClick={() => void keep()} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              Keep my account
            </Button>
            <Button
              variant="ghost"
              className="mt-2 w-full text-gray-600"
              disabled={saving}
              onClick={() => {
                forgetKeepOffer();
                router.replace("/discover");
              }}
            >
              Continue with deletion
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-gray-900">Please sign in first</h1>
            <p className="mt-2 text-sm text-gray-600">To keep an account that is due to be deleted, sign in to it.</p>
            <Button asChild className="mt-6 w-full bg-[#93C01F] text-white hover:bg-[#82ab1b]">
              <Link href="/auth/login">Sign in</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

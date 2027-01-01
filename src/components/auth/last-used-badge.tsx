"use client";

import { useSyncExternalStore } from "react";
import { lastSignInFrom, type SignInMethod } from "@/lib/last-sign-in";
import { cn } from "@/lib/utils";

const noSubscribe = () => () => {};

/** Null on the server and for a browser that has never signed in. */
export function useLastSignIn(): SignInMethod | null {
  return useSyncExternalStore(noSubscribe, () => lastSignInFrom(document.cookie), () => null);
}

/** Place it with `className`: in a row beside a field label, or on a button's corner. */
export function LastUsedBadge({ id, className }: { id?: string; className?: string }) {
  return (
    <span
      id={id}
      className={cn(
        "pointer-events-none rounded-full border border-[#93C01F]/50 bg-[#f4f9e6] px-2 text-[10px] font-semibold leading-4 text-[#4d6410] shadow-sm",
        className,
      )}
    >
      Last used
    </span>
  );
}

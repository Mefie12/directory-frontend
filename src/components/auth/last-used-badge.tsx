"use client";

import { useSyncExternalStore } from "react";
import { lastSignInFrom, type SignInMethod } from "@/lib/last-sign-in";

const noSubscribe = () => () => {};

/** Null on the server and for a browser that has never signed in. */
export function useLastSignIn(): SignInMethod | null {
  return useSyncExternalStore(noSubscribe, () => lastSignInFrom(document.cookie), () => null);
}

/** Sits on the top-right corner of a sign-in button, which must be `relative`. */
export function LastUsedBadge() {
  return (
    <span className="pointer-events-none absolute -top-2 right-2 rounded-full border border-[#93C01F]/50 bg-[#f4f9e6] px-2 text-[10px] font-semibold leading-4 text-[#4d6410] shadow-sm">
      Last used
    </span>
  );
}

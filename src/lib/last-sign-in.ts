/**
 * Which way this browser last signed in, shown as a "Last used" badge on sign in.
 * Holds the method name only, never anything about the person, and outlives logout.
 * No imports, so scripts/verify-last-sign-in.mjs can exercise it directly.
 */

export type SignInMethod = "google" | "password";

export const LAST_SIGN_IN_COOKIE = "mefie_last_sign_in";

/** 12 months, renewed on every sign-in. */
export const LAST_SIGN_IN_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export function isSignInMethod(value: unknown): value is SignInMethod {
  return value === "google" || value === "password";
}

/** The remembered method in a `document.cookie` string, or null. */
export function lastSignInFrom(cookieString: string): SignInMethod | null {
  const prefix = `${LAST_SIGN_IN_COOKIE}=`;
  const part = cookieString.split(";").map((p) => p.trim()).find((p) => p.startsWith(prefix));
  const value = part?.slice(prefix.length);
  return isSignInMethod(value) ? value : null;
}

/**
 * Call only after a sign-in succeeded. The server sets the cookie because Safari keeps
 * script-set cookies for only 7 days. Never blocks or fails the sign-in itself.
 */
export function rememberSignInMethod(method: SignInMethod): void {
  void fetch("/api/session/last-method", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ method }),
    // Finishes even when the sign-in navigates away straight after.
    keepalive: true,
  }).catch(() => {});
}

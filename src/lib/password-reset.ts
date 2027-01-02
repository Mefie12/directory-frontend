/**
 * Password reset calls. They go straight to Laravel, as the reset itself always has: through
 * the Next.js proxy every visitor would share its address, and so one rate limit.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://me-fie.co.uk";

export type ResetLinkState =
  | { status: "works"; secondsLeft: number | null }
  | { status: "dead"; message: string };

/**
 * Asks whether the emailed link still works, without using it. If the question cannot be
 * answered, the link counts as working with no known expiry: submitting checks it again.
 */
export async function checkResetLink(email: string, token: string): Promise<ResetLinkState> {
  try {
    const response = await fetch(`${API_URL}/api/reset_password/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, token }),
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as { seconds_left?: unknown; message?: unknown };

    if (response.ok && typeof data.seconds_left === "number") {
      return { status: "works", secondsLeft: data.seconds_left };
    }
    if (response.status === 422 && typeof data.message === "string") {
      return { status: "dead", message: data.message };
    }
  } catch {
    // Offline or blocked: fall through.
  }
  return { status: "works", secondsLeft: null };
}

export async function resetPassword(body: {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}): Promise<{ ok: true } | { ok: false; linkDead: boolean; message: string }> {
  const response = await fetch(`${API_URL}/api/reset_password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) return { ok: true };

  const data = (await response.json().catch(() => ({}))) as { message?: string };
  const message = data.message || "Failed to reset password. Please try again.";
  // The two messages Laravel uses for a link that no longer works.
  return { ok: false, linkDead: /reset token/i.test(message), message };
}

/** V2 Phase 7: closing an account and keeping it (md files/V2-phase7-account-deletion-prd.md). */
import { tokenFromBody } from "@/lib/auth-cookie";
import { getAuthToken, sessionRequest } from "@/lib/client-auth";

export interface DeletionBlocker {
  code: string;
  name: string;
  slug: string;
  status: string;
}

export interface AccountDeletionOverview {
  available: boolean;
  blockers: DeletionBlocker[];
  grace_days: number;
  scheduled_for: string;
  listings: number;
  published_listings: number;
  has_paid_plan: boolean;
}

export class AccountDeletionError extends Error {
  constructor(
    message: string,
    public status: number,
    public blockers: DeletionBlocker[] = [],
    public retryAfter: number | null = null,
  ) {
    super(message);
  }
}

async function request<T>(path: string, method: "GET" | "POST" | "DELETE", body?: unknown): Promise<T> {
  const token = getAuthToken();
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const errors = Object.values((data.errors ?? {}) as Record<string, string[]>);
    throw new AccountDeletionError(
      errors[0]?.[0] ?? (data.message as string) ?? "Something went wrong. Please try again.",
      response.status,
      (data.blockers as DeletionBlocker[]) ?? [],
      typeof data.retry_after === "number" ? data.retry_after : null,
    );
  }
  return data as T;
}

export const getAccountDeletion = async () => (await request<{ data: AccountDeletionOverview }>("/api/account/deletion", "GET")).data;

export const sendDeletionCode = () => request<{ retry_after?: number }>("/api/account/deletion/code", "POST", {});

export const confirmDeletion = async (code: string) =>
  (await request<{ data: { scheduled_for: string } }>("/api/account/deletion", "POST", { code })).data.scheduled_for;

export const startUserDeletion = async (userId: string, reason: string) =>
  (await request<{ data: { scheduled_for: string } }>(`/api/users/${userId}/deletion`, "POST", { reason })).data.scheduled_for;

export const cancelUserDeletion = (userId: string) => request<unknown>(`/api/users/${userId}/deletion`, "DELETE");

/**
 * "Keep my account". Returns the session token for a token session, or undefined when the
 * server has already set the session cookie.
 */
export async function keepAccount(restoreToken: string): Promise<string | undefined> {
  const session = await sessionRequest("keep", { restore_token: restoreToken });
  if (session.mode === "cookie") {
    if (!session.ok) throw new AccountDeletionError((session.data.message as string) || "Couldn't keep your account.", session.status);
    return undefined;
  }
  return tokenFromBody(await request<unknown>("/api/account/deletion/restore", "POST", { restore_token: restoreToken })) ?? undefined;
}

export function formatDeletionDate(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : "soon";
}

// ── The offer to keep an account, carried from sign-in to /auth/keep-account ─────────────

export interface KeepOffer {
  restoreToken: string;
  scheduledFor: string;
}

const OFFER_KEY = "mefie:keep-account";

/** The offer in a refused sign-in response, or null when it was refused for another reason. */
export function keepOfferFrom(data: Record<string, unknown>): KeepOffer | null {
  return data.code === "account_pending_deletion" && typeof data.restore_token === "string" && typeof data.scheduled_for === "string"
    ? { restoreToken: data.restore_token, scheduledFor: data.scheduled_for }
    : null;
}

export function rememberKeepOffer(offer: KeepOffer): void {
  sessionStorage.setItem(OFFER_KEY, JSON.stringify(offer));
}

/** From this tab's sign-in, or from the address fragment after Google. The fragment is then cleared. */
export function takeKeepOffer(): KeepOffer | null {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const restoreToken = fragment.get("restore_token");
  if (restoreToken) {
    const offer = { restoreToken, scheduledFor: fragment.get("scheduled_for") ?? "" };
    window.history.replaceState(null, "", window.location.pathname);
    rememberKeepOffer(offer);
    return offer;
  }
  try {
    return JSON.parse(sessionStorage.getItem(OFFER_KEY) ?? "null") as KeepOffer | null;
  } catch {
    return null;
  }
}

export function forgetKeepOffer(): void {
  sessionStorage.removeItem(OFFER_KEY);
}

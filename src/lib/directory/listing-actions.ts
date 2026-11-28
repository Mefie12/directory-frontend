/**
 * The free listing action bar (V2 Phase 6.1, md files/V2-phase6-listing-actions-cta-spec.md §4.1).
 *
 * Every listing gets its contact actions at the top of its page, built only from
 * data the listing already has. Website and WhatsApp come from the API's `links`
 * field, which only holds links that pass the outbound-link policy.
 */

export type ListingActionKind =
  | "call"
  | "whatsapp"
  | "website"
  | "directions"
  | "email"
  | "tickets"
  | "register"
  | "online"
  /** V2 Phase 6.4/6.5: a promoted CTA ("featured button"). */
  | "cta";

export interface ListingAction {
  kind: ListingActionKind;
  /** Visible text: every action has a text label (WCAG 2.5.3). */
  label: string;
  href: string;
  /** Opens in a new tab (web links); tel:/mailto: open in place. */
  external: boolean;
  /** For "call": the number to show and copy on devices that can't dial. */
  phone?: string;
  /** A paid promoted CTA: brand colour, star icon, rel="sponsored", shown first. */
  promoted?: boolean;
  /** The promoted CTA's id, for the per-button counts. */
  ctaId?: number;
  /** A download-app CTA's store links; the phone picks its own store. */
  stores?: { app_store: string | null; play_store: string | null } | null;
}

/** V2 Phase 6.4: a promoted CTA as the public listing API sends it (visible ones only). */
export interface ApiListingCta {
  id: number;
  position: number;
  type: "link" | "call" | "whatsapp" | "email" | "download_app";
  label_key: string;
  href: string | null;
  stores: { app_store: string | null; play_store: string | null } | null;
  external: boolean;
}

/** Button text for each CTA label key (custom labels are not in v1). */
export const CTA_LABELS: Record<string, string> = {
  book_now: "Book now",
  order_online: "Order online",
  shop_now: "Shop now",
  get_a_quote: "Get a quote",
  learn_more: "Learn more",
  donate: "Donate",
  join_us: "Join us",
  call_now: "Call now",
  chat_on_whatsapp: "Chat on WhatsApp",
  send_email: "Send email",
  get_the_app: "Get the app",
};

export function ctaLabel(labelKey: string): string {
  return CTA_LABELS[labelKey] ?? "Learn more";
}

/** Promoted CTAs as actions, in their position order. Unsafe or empty links are dropped. */
export function promotedActions(ctas: ApiListingCta[] | null | undefined): ListingAction[] {
  return [...(ctas ?? [])]
    .sort((a, b) => a.position - b.position)
    .flatMap((cta): ListingAction[] => {
      const stores = cta.type === "download_app" ? cta.stores : null;
      const href = stores ? webUrl(stores.app_store) ?? webUrl(stores.play_store) : safeCtaHref(cta.href);
      if (!href) return [];
      return [{
        kind: "cta",
        label: ctaLabel(cta.label_key),
        href,
        external: cta.external,
        promoted: true,
        ctaId: cta.id,
        stores: stores ? { app_store: webUrl(stores.app_store), play_store: webUrl(stores.play_store) } : null,
      }];
    });
}

/** The backend builds CTA links; accept only web, tel: and mailto: links all the same. */
function safeCtaHref(href: string | null): string | null {
  if (!href) return null;
  if (/^(tel|mailto):/i.test(href)) return href;
  return webUrl(href);
}

export interface ListingActionSource {
  type?: string;
  phone?: string | null;
  email?: string | null;
  /** Policy-checked links from the API (`links`). */
  website?: string | null;
  whatsapp?: string | null;
  directionsUrl?: string | null;
  /** V2 Phase 6.4: visible promoted CTAs; they lead the bar. */
  ctas?: ApiListingCta[] | null;
  event?: {
    attendance_type?: string;
    purchase_method?: string;
    event_ticket_url?: string;
    registration_url?: string;
    online_access_policy?: string;
    event_online_url?: string;
  } | null;
}

/** Whether the listing action bar is switched on (Vercel env, default off; spec Q-11). */
export function isListingActionBarEnabled(): boolean {
  return process.env.NEXT_PUBLIC_LISTING_ACTION_BAR === "true";
}

/** Only plain web links; anything else (javascript:, data:, relative) is dropped. */
function webUrl(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** A dialable number: digits with an optional leading +, at least 6 digits. */
function dialable(phone?: string | null): string | null {
  const compact = phone?.replace(/[\s().-]/g, "") ?? "";
  return /^\+?\d{6,15}$/.test(compact) ? compact : null;
}

/** A plausible email address for a mailto: link. */
function emailAddress(email?: string | null): string | null {
  const trimmed = email?.trim() ?? "";
  return /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+$/.test(trimmed) ? trimmed : null;
}

/**
 * Ordered actions for a listing: promoted CTAs first (Phase 6.4), then
 * Business / community: Call, WhatsApp, Website, Directions, Email.
 * Event: Get tickets / Register, Join online, Directions (spec §4.1).
 */
export function buildListingActions(source: ListingActionSource): ListingAction[] {
  const actions: ListingAction[] = promotedActions(source.ctas);
  const directions = webUrl(source.directionsUrl);

  if (source.type === "event") {
    const event = source.event;
    const tickets =
      event?.attendance_type === "paid" && event.purchase_method === "external_url" ? webUrl(event.event_ticket_url) : null;
    const register =
      event?.attendance_type === "free_registration_required" ? webUrl(event.registration_url) : null;
    const online = event?.online_access_policy === "public_link" ? webUrl(event.event_online_url) : null;

    if (tickets) actions.push({ kind: "tickets", label: "Get tickets", href: tickets, external: true });
    if (register) actions.push({ kind: "register", label: "Register", href: register, external: true });
    if (online) actions.push({ kind: "online", label: "Join online", href: online, external: true });
    if (directions) actions.push({ kind: "directions", label: "Directions", href: directions, external: true });
    return actions;
  }

  const phone = dialable(source.phone);
  const whatsapp = webUrl(source.whatsapp);
  const website = webUrl(source.website);
  const email = emailAddress(source.email);

  if (phone) actions.push({ kind: "call", label: "Call", href: `tel:${phone}`, external: false, phone: source.phone?.trim() });
  if (whatsapp) actions.push({ kind: "whatsapp", label: "WhatsApp", href: whatsapp, external: true });
  if (website) actions.push({ kind: "website", label: "Website", href: website, external: true });
  if (directions) actions.push({ kind: "directions", label: "Directions", href: directions, external: true });
  if (email) actions.push({ kind: "email", label: "Email", href: `mailto:${email}`, external: false });

  return actions;
}

/**
 * Link attributes (spec Q-16): a paid CTA is `sponsored`; free links never are; contact
 * schemes (tel:, mailto:) get no `rel`.
 */
export function actionRel(action: ListingAction): string | undefined {
  if (!action.external) return undefined;
  if (action.promoted) return "sponsored noopener noreferrer";
  if (action.kind === "whatsapp") return "noopener noreferrer";
  return "nofollow noopener noreferrer";
}

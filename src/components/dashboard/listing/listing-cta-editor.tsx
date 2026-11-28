"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, LockSimple, PencilSimple, Plus, Star, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ListingActionBar } from "@/components/directory/listing-actions";
import {
  createListingCta,
  deleteListingCta,
  getListingCtas,
  ListingCtaError,
  reorderListingCtas,
  updateListingCta,
  type ListingCtaInput,
  type ListingCtaManagement,
  type ListingCtaRow,
  type ListingCtaType,
} from "@/lib/api";
import { getAuthToken } from "@/lib/client-auth";
import { CTA_LABELS, ctaLabel, promotedActions, type ApiListingCta } from "@/lib/directory/listing-actions";
import { cn } from "@/lib/utils";

const TYPE_OPTIONS: { value: ListingCtaType; label: string }[] = [
  { value: "link", label: "Link to a web page" },
  { value: "call", label: "Phone call" },
  { value: "whatsapp", label: "WhatsApp chat" },
  { value: "email", label: "Email" },
  { value: "download_app", label: "Download our app" },
];

const LINK_LABELS = ["book_now", "order_online", "shop_now", "get_a_quote", "learn_more", "donate", "join_us"];

const STATE_BADGE: Record<ListingCtaRow["state"], { label: string; className: string }> = {
  live: { label: "Live", className: "bg-[#F4F9E8] text-[#5F8B0A]" },
  paused_plan: { label: "Paused on your plan", className: "bg-amber-50 text-amber-800" },
  disabled_by_admin: { label: "Removed by Mefie", className: "bg-red-50 text-red-700" },
  hidden: { label: "Hidden", className: "bg-amber-50 text-amber-800" },
};

const token = () => getAuthToken() ?? undefined;

function planName(plan: string | null): string {
  return plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : "a higher";
}

/** One line describing where a button goes. */
function destinationSummary(row: ListingCtaRow): string {
  const d = row.destination;
  switch (row.type) {
    case "link":
      return d.url ?? "";
    case "call":
      return d.phone ?? "";
    case "whatsapp":
      return `WhatsApp ${d.phone ?? ""}`;
    case "email":
      return d.email ?? "";
    case "download_app":
      return [d.app_store_url && "App Store", d.play_store_url && "Google Play"].filter(Boolean).join(" and ");
  }
}

/** The editor's rows as the public page would get them (live ones only), for the preview. */
function previewCtas(items: ListingCtaRow[]): ApiListingCta[] {
  return items
    .filter((row) => row.state === "live")
    .map((row) => ({
      id: row.id,
      position: row.position,
      type: row.type,
      label_key: row.label_key,
      href: row.href ?? "#",
      stores: row.type === "download_app" ? { app_store: row.destination.app_store_url ?? null, play_store: row.destination.play_store_url ?? null } : null,
      external: row.type !== "call" && row.type !== "email",
    }));
}

/**
 * V2 Phase 6.5: "Featured buttons", the paid promoted CTAs (spec §4.2), on the dashboard
 * listing page. Pro gets 1 and Advance 2; on Basic the section shows locked with what the
 * button would look like. Hidden while CTAs are switched off or for members who can't edit.
 */
export function ListingCtaEditor({ listingSlug }: { listingSlug: string }) {
  const [state, setState] = useState<"loading" | "ready" | "hidden" | "error">("loading");
  const [data, setData] = useState<ListingCtaManagement | null>(null);
  const [editing, setEditing] = useState<ListingCtaRow | "new" | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const fetchCtas = useCallback(
    () =>
      getListingCtas(listingSlug, token())
        .then((result) => {
          setData(result);
          setState(result ? "ready" : "hidden");
        })
        .catch(() => setState("error")),
    [listingSlug],
  );

  useEffect(() => {
    void fetchCtas();
  }, [fetchCtas]);

  if (state === "hidden") return null;
  if (state === "loading") return <div className="h-40 animate-pulse rounded-xl border border-gray-100 bg-white" aria-label="Loading featured buttons" />;
  if (state === "error" || !data) {
    return (
      <div className="rounded-xl border border-gray-100 bg-white p-4 text-sm text-gray-600">
        <p>Couldn&apos;t load your featured buttons.</p>
        <Button variant="link" size="sm" className="h-auto px-0 text-[#5F8B0A]" onClick={() => { setState("loading"); void fetchCtas(); }}>
          Try again
        </Button>
      </div>
    );
  }

  const locked = data.slots === 0 && data.items.length === 0;
  const canAdd = data.items.length < data.slots;
  const preview = promotedActions(previewCtas(data.items));

  const move = async (index: number, direction: -1 | 1) => {
    const ids = data.items.map((row) => row.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setBusyId(data.items[index].id);
    try {
      setData(await reorderListingCtas(listingSlug, ids, token()));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't change the order.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (row: ListingCtaRow) => {
    setBusyId(row.id);
    try {
      await deleteListingCta(listingSlug, row.id, token());
      toast.success("Button removed.");
      setConfirmDelete(null);
      await fetchCtas();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't remove the button.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="featured-buttons-heading" className="rounded-xl border border-gray-100 bg-white p-4" data-testid="cta-editor">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="featured-buttons-heading" className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
            <Star className="h-4 w-4 text-[#93C01F]" weight="fill" aria-hidden="true" /> Featured buttons
          </h3>
          <p className="mt-0.5 text-xs text-gray-500">
            {locked
              ? "Put your own button, like Book now, first on your listing."
              : `${data.items.length} of ${data.slots} on your plan. Shown first on your listing, in your brand colour.`}
          </p>
        </div>
        {canAdd && (
          <Button size="sm" className="bg-[#93C01F] text-white hover:bg-[#82ab1b]" onClick={() => setEditing("new")}>
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Add
          </Button>
        )}
      </div>

      {locked ? (
        <div className="mt-3 space-y-3">
          <ListingActionBar
            actions={[{ kind: "cta", label: "Book now", href: "#", external: false, promoted: true }]}
            disabled
            className="opacity-60"
          />
          <p className="flex items-start gap-2 text-xs text-gray-600">
            <LockSimple className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Featured buttons come with the {planName(data.required_plan)} plan.
          </p>
        </div>
      ) : (
        <>
          {data.items.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {data.items.map((row, index) => {
                const badge = STATE_BADGE[row.state];
                return (
                  <li key={row.id} className="rounded-lg border border-gray-100 p-3" data-testid="cta-row">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-900">{ctaLabel(row.label_key)}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", badge.className)}>{badge.label}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-gray-500" title={destinationSummary(row)}>
                      {destinationSummary(row)}
                    </p>
                    {row.message && <p className="mt-1 text-xs text-amber-800">{row.message}</p>}
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Button size="sm" variant="outline" className="h-8" onClick={() => setEditing(row)}>
                        <PencilSimple className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Edit
                      </Button>
                      {data.items.length > 1 && (
                        <>
                          <Button size="sm" variant="outline" className="h-8 px-2" disabled={index === 0 || busyId !== null} onClick={() => void move(index, -1)} aria-label={`Move ${ctaLabel(row.label_key)} up`}>
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button size="sm" variant="outline" className="h-8 px-2" disabled={index === data.items.length - 1 || busyId !== null} onClick={() => void move(index, 1)} aria-label={`Move ${ctaLabel(row.label_key)} down`}>
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </>
                      )}
                      {confirmDelete === row.id ? (
                        <Button size="sm" className="h-8 bg-red-600 text-white hover:bg-red-700" disabled={busyId === row.id} onClick={() => void remove(row)}>
                          Confirm remove
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" className="h-8 text-red-600 hover:text-red-700" onClick={() => setConfirmDelete(row.id)}>
                          <Trash className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Remove
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-gray-500">No featured buttons yet.</p>
          )}

          {data.items.length >= data.slots && data.required_plan && (
            <p className="mt-3 flex items-start gap-2 text-xs text-gray-600">
              <LockSimple className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              More featured buttons come with the {planName(data.required_plan)} plan.
            </p>
          )}

          {preview.length > 0 && (
            <div className="mt-4 border-t border-gray-100 pt-3">
              <p className="text-xs font-semibold text-gray-700">Where it will appear</p>
              <p className="mb-2 text-xs text-gray-500">First at the top of your listing, on the phone&apos;s bottom bar, and in the Get in touch card.</p>
              <ListingActionBar actions={preview} disabled max={4} />
            </div>
          )}
        </>
      )}

      {editing && (
        <CtaFormDialog
          listingSlug={listingSlug}
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void fetchCtas();
          }}
        />
      )}
    </section>
  );
}

function CtaFormDialog({
  listingSlug,
  row,
  onClose,
  onSaved,
}: {
  listingSlug: string;
  row: ListingCtaRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const d = row?.destination ?? {};
  const [type, setType] = useState<ListingCtaType>(row?.type ?? "link");
  const [labelKey, setLabelKey] = useState(row?.type === "link" ? row.label_key : "book_now");
  const [url, setUrl] = useState(d.url ?? "");
  const [utm, setUtm] = useState(row?.utm_enabled ?? true);
  const [phone, setPhone] = useState(d.phone ?? "");
  const [countryCode, setCountryCode] = useState(d.phone ? "" : "GH");
  const [message, setMessage] = useState(d.message ?? "");
  const [email, setEmail] = useState(d.email ?? "");
  const [subject, setSubject] = useState(d.subject ?? "");
  const [appStore, setAppStore] = useState(d.app_store_url ?? "");
  const [playStore, setPlayStore] = useState(d.play_store_url ?? "");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const input = (): ListingCtaInput => {
    switch (type) {
      case "link":
        return { type, label_key: labelKey, url, utm_enabled: utm };
      case "call":
        return { type, phone, country_code: countryCode || (phone.startsWith("+") ? "ZZ" : "GH") };
      case "whatsapp":
        return { type, phone, country_code: countryCode || (phone.startsWith("+") ? "ZZ" : "GH"), message };
      case "email":
        return { type, email, subject };
      case "download_app":
        return { type, app_store_url: appStore || undefined, play_store_url: playStore || undefined };
    }
  };

  const save = async () => {
    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      if (row) await updateListingCta(listingSlug, row.id, input(), token());
      else await createListingCta(listingSlug, input(), token());
      toast.success(row ? "Button updated." : "Button added.");
      onSaved();
    } catch (error) {
      if (error instanceof ListingCtaError) {
        setErrors(error.errors);
        const fieldless = error.errors.destination?.[0] ?? (Object.keys(error.errors).length === 0 ? error.message : null);
        setFormError(fieldless);
      } else {
        setFormError("Couldn't save the button. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (key: string) => errors[key]?.[0] && <p className="text-xs text-red-600">{errors[key][0]}</p>;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{row ? "Edit featured button" : "Add a featured button"}</DialogTitle>
          <DialogDescription>It appears first on your listing, in your brand colour.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="cta-type">What should it do?</Label>
            <Select value={type} onValueChange={(value) => setType(value as ListingCtaType)}>
              <SelectTrigger id="cta-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldError("type")}
          </div>

          {type === "link" && (
            <>
              <div className="space-y-1">
                <Label htmlFor="cta-label">Button text</Label>
                <Select value={labelKey} onValueChange={setLabelKey}>
                  <SelectTrigger id="cta-label">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LINK_LABELS.map((key) => (
                      <SelectItem key={key} value={key}>
                        {CTA_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldError("label_key")}
              </div>
              <div className="space-y-1">
                <Label htmlFor="cta-url">Web address</Label>
                <Input id="cta-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" maxLength={2048} />
                {fieldError("url")}
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <Checkbox checked={utm} onCheckedChange={(checked) => setUtm(checked === true)} />
                Tag visits from Mefie in my analytics (UTM)
              </label>
            </>
          )}

          {(type === "call" || type === "whatsapp") && (
            <div className="grid grid-cols-[90px_1fr] gap-2">
              <div className="space-y-1">
                <Label htmlFor="cta-country">Country</Label>
                <Input id="cta-country" value={countryCode} onChange={(event) => setCountryCode(event.target.value)} placeholder="GH" maxLength={6} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cta-phone">Phone number</Label>
                <Input id="cta-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="024 123 4567" maxLength={40} />
              </div>
              <div className="col-span-2">{fieldError("phone")}{fieldError("country_code")}</div>
            </div>
          )}

          {type === "whatsapp" && (
            <div className="space-y-1">
              <Label htmlFor="cta-message">First message (optional)</Label>
              <Textarea id="cta-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={200} rows={2} placeholder="Hello, I found you on Mefie" />
              {fieldError("message")}
            </div>
          )}

          {type === "email" && (
            <>
              <div className="space-y-1">
                <Label htmlFor="cta-email">Email address</Label>
                <Input id="cta-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={255} />
                {fieldError("email")}
              </div>
              <div className="space-y-1">
                <Label htmlFor="cta-subject">Subject (optional)</Label>
                <Input id="cta-subject" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={150} />
                {fieldError("message")}
              </div>
            </>
          )}

          {type === "download_app" && (
            <>
              <div className="space-y-1">
                <Label htmlFor="cta-app-store">App Store link</Label>
                <Input id="cta-app-store" type="url" value={appStore} onChange={(event) => setAppStore(event.target.value)} placeholder="https://apps.apple.com/..." />
                {fieldError("app_store_url")}
              </div>
              <div className="space-y-1">
                <Label htmlFor="cta-play-store">Google Play link</Label>
                <Input id="cta-play-store" type="url" value={playStore} onChange={(event) => setPlayStore(event.target.value)} placeholder="https://play.google.com/..." />
                {fieldError("play_store_url")}
              </div>
            </>
          )}

          {formError && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{formError}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" className="bg-[#93C01F] text-white hover:bg-[#82ab1b]" disabled={saving}>
              {saving ? "Saving…" : row ? "Save" : "Add button"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

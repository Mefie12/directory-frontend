import { NextRequest } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

type Context = { params: Promise<{ listing_slug: string; ctaId: string }> };

const path = (slug: string, ctaId: string) => `listing/${encodeURIComponent(slug)}/ctas/${encodeURIComponent(ctaId)}`;

/** V2 Phase 6.5: change or remove one featured button. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const { listing_slug, ctaId } = await params;
  return proxyLaravelJson(request, { path: path(listing_slug, ctaId), method: "PATCH" });
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { listing_slug, ctaId } = await params;
  return proxyLaravelJson(request, { path: path(listing_slug, ctaId), method: "DELETE" });
}

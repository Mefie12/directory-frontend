import { NextRequest } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

type Context = { params: Promise<{ listing_slug: string }> };

/** V2 Phase 6.5: put a listing's featured buttons in a new order. */
export async function POST(request: NextRequest, { params }: Context) {
  const { listing_slug } = await params;
  return proxyLaravelJson(request, { path: `listing/${encodeURIComponent(listing_slug)}/ctas/reorder`, method: "POST" });
}

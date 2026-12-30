import { NextRequest } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

type Context = { params: Promise<{ listing_slug: string }> };

/** V2 Phase 6.5: a listing's promoted CTAs (featured buttons) for its editors. */
export async function GET(request: NextRequest, { params }: Context) {
  const { listing_slug } = await params;
  return proxyLaravelJson(request, { path: `listing/${encodeURIComponent(listing_slug)}/ctas` });
}

export async function POST(request: NextRequest, { params }: Context) {
  const { listing_slug } = await params;
  return proxyLaravelJson(request, { path: `listing/${encodeURIComponent(listing_slug)}/ctas`, method: "POST" });
}

import { NextRequest, NextResponse } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

type RouteContext = { params: Promise<{ listingSlug: string; ctaId: string; action: string }> };

const ACTIONS = new Set(["disable", "restore"]);

/** V2 Phase 6.5: take down or restore a featured button (POST /admin/listing-links/{listing}/cta/{cta}/{action}). */
export async function POST(request: NextRequest, context: RouteContext) {
  const { listingSlug, ctaId, action } = await context.params;
  if (!/^\d+$/.test(ctaId) || !ACTIONS.has(action)) {
    return NextResponse.json({ error: "Unsupported link action." }, { status: 404 });
  }
  return proxyLaravelJson(request, {
    path: `admin/listing-links/${encodeURIComponent(listingSlug)}/cta/${ctaId}/${action}`,
    method: "POST",
  });
}

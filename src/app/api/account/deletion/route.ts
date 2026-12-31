import { NextRequest } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

/** V2 Phase 7: whether this person can close their account, and what would happen. */
export async function GET(request: NextRequest) {
  return proxyLaravelJson(request, { path: "account/deletion" });
}

/** Starts the grace period: {code}. */
export async function POST(request: NextRequest) {
  return proxyLaravelJson(request, { path: "account/deletion", method: "POST" });
}

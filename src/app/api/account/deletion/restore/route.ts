import { NextRequest } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

/** V2 Phase 7: "Keep my account" when the session is a token. Cookie sessions use /api/session/keep. */
export async function POST(request: NextRequest) {
  return proxyLaravelJson(request, { path: "account/deletion/restore", method: "POST" });
}

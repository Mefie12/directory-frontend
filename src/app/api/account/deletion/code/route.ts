import { NextRequest } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

/** V2 Phase 7: emails the code that confirms closing the account. */
export async function POST(request: NextRequest) {
  return proxyLaravelJson(request, { path: "account/deletion/code", method: "POST" });
}

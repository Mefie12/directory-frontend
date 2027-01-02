import { NextRequest } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

// The industries an organization can pick. 404 from Laravel while ORGANIZATIONS_ENABLED is off.
export async function GET(request: NextRequest) {
  return proxyLaravelJson(request, { path: "organization-industries" });
}

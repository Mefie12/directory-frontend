import { NextRequest, NextResponse } from "next/server";
import { proxyLaravelJson } from "@/lib/bff/proxy-laravel";

type Context = { params: Promise<{ user_id: string }> };

/** V2 Phase 7: an admin starts (POST {reason}) or cancels (DELETE) closing a user's account. */
async function forward(request: NextRequest, { params }: Context, method: "POST" | "DELETE") {
  const { user_id } = await params;
  if (!/^\d+$/.test(user_id)) return NextResponse.json({ error: "Unsupported user." }, { status: 404 });
  return proxyLaravelJson(request, { path: `users/${user_id}/deletion`, method });
}

export const POST = (request: NextRequest, context: Context) => forward(request, context, "POST");
export const DELETE = (request: NextRequest, context: Context) => forward(request, context, "DELETE");

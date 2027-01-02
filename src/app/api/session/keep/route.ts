import { NextRequest, NextResponse } from "next/server";
import { authCookieEnabled } from "@/lib/auth-cookie";
import { API_BASE_URL, finishSession } from "@/lib/bff/session-cookie";
import { visitorHeaders } from "@/lib/bff/visitor-headers";

/** POST /api/session/keep {restore_token}: "Keep my account", then sets the httpOnly session cookie (V2 Phase 7). */
export async function POST(request: NextRequest) {
  if (!authCookieEnabled()) return NextResponse.json({ message: "Not found." }, { status: 404 });

  try {
    const upstream = await fetch(`${API_BASE_URL}/api/account/deletion/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...visitorHeaders(request) },
      body: await request.text(),
      cache: "no-store",
    });
    return await finishSession(request, upstream);
  } catch (error) {
    console.error("session keep error:", error);
    return NextResponse.json({ message: "Could not reach the sign-in service." }, { status: 502 });
  }
}

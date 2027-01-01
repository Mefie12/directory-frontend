import { NextRequest, NextResponse } from "next/server";
import { isSecureRequest } from "@/lib/auth-cookie";
import { LAST_SIGN_IN_COOKIE, LAST_SIGN_IN_MAX_AGE_SECONDS, isSignInMethod } from "@/lib/last-sign-in";

/**
 * POST /api/session/last-method {method}: remembers how this browser last signed in.
 * Works in both sign-in modes. The cookie is a display hint only and grants nothing.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { method?: unknown } | null;
  const method = body?.method;
  if (!isSignInMethod(method)) {
    return NextResponse.json({ message: "Unknown sign-in method." }, { status: 422 });
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(LAST_SIGN_IN_COOKIE, method, {
    // Readable by the sign-in page; not secret.
    httpOnly: false,
    secure: isSecureRequest(request.nextUrl.protocol, request.headers.get("x-forwarded-proto")),
    sameSite: "lax",
    path: "/",
    maxAge: LAST_SIGN_IN_MAX_AGE_SECONDS,
  });
  return response;
}

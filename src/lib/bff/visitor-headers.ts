import { extractClientIp } from "@/lib/bff/extract-client-ip";

/**
 * Tells Laravel which visitor a proxied request is for. Without this every signed-out visitor
 * arrives from this server's address and shares one rate limit. Laravel believes the address
 * only when the secret matches its own FRONTEND_PROXY_SECRET; with no secret set, nothing is sent.
 *
 * Server only: never expose FRONTEND_PROXY_SECRET through a NEXT_PUBLIC_ variable.
 */
export function visitorHeaders(request: Pick<Request, "headers">): Record<string, string> {
  const secret = process.env.FRONTEND_PROXY_SECRET?.trim();
  if (!secret) return {};

  const ip = extractClientIp(request);
  return ip ? { "X-Visitor-Ip": ip, "X-Proxy-Secret": secret } : {};
}

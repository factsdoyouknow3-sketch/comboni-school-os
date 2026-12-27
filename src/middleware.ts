import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge middleware — the anonymous API gate.
 *
 * Everything under /api/* must show evidence of a session before a route
 * handler ever runs. This is a PRESENCE CHECK ONLY: the edge runtime has
 * no Prisma/DB access, so real session validation + role checks stay in
 * the route handlers (requireUser / requireRole in src/lib/api.ts).
 *
 * Session carriers — EITHER one passes the gate:
 *   1. the `comboni_session` cookie (SameSite=None + Secure, so it still
 *      travels when the app is embedded in a cross-site iframe), and
 *   2. the `x-session-token` header — the fallback channel for
 *      cookie-blocked contexts, where the browser refuses to store or
 *      send the cookie. The header must be honoured here, not just the
 *      cookie, or those sessions would be locked out of every API call.
 */

const SESSION_COOKIE = "comboni_session";
const SESSION_TOKEN_HEADER = "x-session-token";

/** Endpoints reachable without any session: the login front-door + public school info. */
const PUBLIC_PATHS = new Set<string>([
  "/api", // API root — service banner
  "/api/auth/login",
  "/api/auth/code-login",
  "/api/auth/demo-accounts",
  "/api/auth/logout",
  "/api/timetable", // public class-timetable directory (exact path — /api/timetable/cell is NOT public)
  "/api/source-info",
]);

export function middleware(req: NextRequest) {
  if (PUBLIC_PATHS.has(req.nextUrl.pathname)) return NextResponse.next();
  if (req.cookies.get(SESSION_COOKIE)?.value || req.headers.get(SESSION_TOKEN_HEADER)) {
    return NextResponse.next();
  }
  return NextResponse.json({ error: "Authentication required" }, { status: 401 });
}

export const config = {
  /* edge gate for the API surface only — pages and static assets are untouched */
  matcher: ["/api/:path*"],
};

import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/*
 * Quick check before admin pages render: no session cookie means straight to the login page.
 * This is only a shortcut. The real check (valid session, staff role, active account)
 * runs on the server in lib/staff-session.ts (admin) and lib/portal-session.ts (portal) for every page and action.
 */
const PUBLIC = new Set(["/admin/login", "/admin/setup", "/admin/forgot", "/admin/set-password", "/portal/login", "/portal/forgot", "/portal/set-password"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.has(pathname)) return NextResponse.next();
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL(pathname.startsWith("/portal") ? "/portal/login" : "/admin/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/portal", "/portal/:path*"],
};

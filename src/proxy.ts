import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic check only: sends visitors without a session cookie to the sign-in page.
 * Real authorization happens close to the data, in every page and API handler.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();

  const signIn = new URL("/sign-in", request.url);
  const path = request.nextUrl.pathname;
  if (path !== "/") signIn.searchParams.set("next", path);
  return NextResponse.redirect(signIn);
}

export const config = {
  // Everything except sign-in, API routes (they answer 401 themselves) and static files.
  matcher: ["/((?!sign-in|api|_next/static|_next/image|favicon\\.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};

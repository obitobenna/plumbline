import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { clerkEnabled } from "@/lib/auth-config";

/**
 * Authentication gate (Next.js 16 `proxy`, formerly middleware).
 * Public: the entry screen and the Clerk sign-in / sign-up pages.
 * Everything else — the whole workspace and its server actions — needs a session.
 *
 * Without Clerk keys the gate is off and every route is open.
 */
const isPublicRoute = createRouteMatcher(["/", "/sign-in(.*)", "/sign-up(.*)", "/demo(.*)", "/docs(.*)", "/api/v1(.*)"]);

export default clerkEnabled
  ? clerkMiddleware(
      async (auth, req) => {
        if (!isPublicRoute(req)) await auth.protect();
      },
      // Send signed-out users to Plumbline's own pages, not Clerk's hosted portal.
      { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
    )
  : () => NextResponse.next();

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};

/**
 * Whether Clerk authentication is configured.
 *
 * NEXT_PUBLIC_* values are inlined at build time on both server and client,
 * so this is a constant for the lifetime of a build. Without keys the app
 * runs open (no sign-in) and says so in the UI.
 */
export const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

"use client";

import { SignIn, SignUp } from "@clerk/nextjs";
import { useTheme } from "@/components/theme/Theme";
import { clerkAppearanceFor } from "./clerkAppearance";

/** The page already shows a Plumbline heading, so Clerk's own card header is hidden. */
const formElements = { header: { display: "none" } } as const;

export function ThemedSignIn() {
  const { resolved } = useTheme();
  return <SignIn appearance={{ ...clerkAppearanceFor(resolved), elements: formElements }} />;
}

export function ThemedSignUp() {
  const { resolved } = useTheme();
  return <SignUp appearance={{ ...clerkAppearanceFor(resolved), elements: formElements }} />;
}

/** Appearance for other Clerk components (user menu) that follows the theme. */
export function useClerkAppearance() {
  return clerkAppearanceFor(useTheme().resolved);
}

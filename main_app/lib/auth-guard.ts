import "server-only"

import { redirect } from "next/navigation"

import { safeAuth } from "@/auth"

/**
 * Ensures the request is authenticated. Returns the user's id on success,
 * or short-circuits with a redirect to sign-in. Use in server components
 * and server actions.
 */
export async function requireUserId(callbackUrl = "/dashboard"): Promise<string> {
  const session = await safeAuth()
  const userId = session?.user?.id
  if (!userId) {
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`)
  }
  return userId
}

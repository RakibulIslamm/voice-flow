"use server"

import { AuthError } from "next-auth"

import { signIn } from "@/auth"

export type SignInState = {
  ok: boolean
  message?: string
  emailSent?: boolean
}

/**
 * Maps Auth.js error `type` to user-friendly copy. Anything we don't
 * specifically recognize falls back to a generic message — we never leak
 * stack traces to the UI.
 */
function authErrorMessage(err: AuthError): string {
  switch (err.type) {
    case "CredentialsSignin":
      return "Invalid email or password."
    case "OAuthAccountNotLinked":
      return "That email is linked to a different sign-in method. Use the original provider."
    case "AccessDenied":
      return "Access denied. Please contact support if this looks wrong."
    case "Verification":
    case "EmailSignInError":
      return "We couldn't send your magic link. Please try again."
    case "AdapterError":
      return "Sign-in is temporarily unavailable. Please try again in a moment."
    default:
      return "Something went wrong signing you in. Please try again."
  }
}

/**
 * Auth.js v5 signals SUCCESS by calling `redirect()`, which throws a special
 * error that Next.js intercepts. We must NOT catch redirect errors — they
 * have to bubble for the redirect to actually happen. Only catch AuthError.
 */
export async function signInWithGoogleAction(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  try {
    const redirectTo = (formData.get("redirectTo") as string) ?? "/dashboard"
    await signIn("google", { redirectTo })
    return { ok: true }
  } catch (err) {
    if (err instanceof AuthError) {
      console.warn("[sign-in/google] AuthError:", err.type, err.message)
      return { ok: false, message: authErrorMessage(err) }
    }
    throw err
  }
}

export async function signInWithEmailAction(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = (formData.get("email") as string | null)?.trim()
  if (!email) return { ok: false, message: "Enter an email address." }

  try {
    const redirectTo = (formData.get("redirectTo") as string) ?? "/dashboard"
    await signIn("resend", {
      email,
      redirectTo,
      redirect: false,
    })
    return {
      ok: true,
      emailSent: true,
      message: `Magic link sent to ${email}. Check your inbox.`,
    }
  } catch (err) {
    if (err instanceof AuthError) {
      console.warn("[sign-in/email] AuthError:", err.type, err.message)
      return { ok: false, message: authErrorMessage(err) }
    }
    if (err instanceof Error) {
      console.warn("[sign-in/email] unexpected:", err.message)
      return {
        ok: false,
        message: "Sign-in is temporarily unavailable. Please try again later.",
      }
    }
    throw err
  }
}

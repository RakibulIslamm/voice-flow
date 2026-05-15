import Link from "next/link"
import { redirect } from "next/navigation"
import { Mic } from "lucide-react"

import { safeAuth } from "@/auth"
import { features, hasAnyAuthProvider } from "@/lib/env"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SetupNotice } from "@/components/setup-notice"

import { SignInForms } from "./sign-in-forms"

type PageProps = {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>
}

function authErrorParam(code: string | undefined): string | null {
  if (!code) return null
  switch (code) {
    case "OAuthAccountNotLinked":
      return "That email is linked to a different sign-in method."
    case "AuthUnavailable":
      return "Sign-in is temporarily unavailable. Please try again."
    case "Verification":
      return "That magic link is invalid or expired. Request a new one."
    default:
      return "Something went wrong. Please try again."
  }
}

export default async function SignInPage({ searchParams }: PageProps) {
  const session = await safeAuth()
  const { callbackUrl, error } = await searchParams
  const redirectTo = callbackUrl ?? "/dashboard"

  if (session?.user) {
    redirect(redirectTo)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-md bg-linear-to-br from-foreground to-foreground/60 text-background">
          <Mic className="size-3.5" />
        </div>
        <span className="font-heading text-xl tracking-tight">VoiceFlow</span>
      </Link>

      <Card className="w-full max-w-sm p-2">
        <CardHeader className="text-center">
          <CardTitle className="font-heading text-2xl">Welcome back</CardTitle>
          <p className="text-sm text-muted-foreground">
            Sign in to manage your voice agents.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {!hasAnyAuthProvider ? (
            <SetupNotice
              title="Authentication isn't configured yet."
              body="No auth providers are enabled. Add credentials for at least one of Google or Resend to allow sign-in."
              missing={[
                ...(!features.google
                  ? ["AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET"]
                  : []),
                ...(!features.resend ? ["RESEND_API_KEY"] : []),
              ]}
            />
          ) : (
            <SignInForms
              redirectTo={redirectTo}
              showGoogle={features.google}
              showEmail={features.resend}
              initialError={authErrorParam(error)}
            />
          )}

          {hasAnyAuthProvider ? (
            <p className="pt-2 text-center text-xs text-muted-foreground">
              By signing in, you agree to our terms and privacy policy.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}

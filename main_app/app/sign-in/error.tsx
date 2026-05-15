"use client"

import { useEffect } from "react"

import { ErrorScreen } from "@/components/error-screen"

export default function SignInError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error("[sign-in/error]", error)
  }, [error])

  return (
    <ErrorScreen
      title="Sign-in is temporarily unavailable."
      description="We couldn't start the sign-in flow. This often means a dependency (database or auth provider) is misconfigured. Try again in a moment."
      digest={error.digest}
      onRetry={unstable_retry}
    />
  )
}

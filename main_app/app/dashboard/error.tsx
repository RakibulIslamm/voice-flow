"use client"

import { useEffect } from "react"

import { ErrorScreen } from "@/components/error-screen"

export default function DashboardError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error("[dashboard/error]", error)
  }, [error])

  return (
    <ErrorScreen
      title="Couldn't load your dashboard."
      description="A page failed to render. This is usually a transient issue — try again, or sign out and back in if it persists."
      digest={error.digest}
      onRetry={unstable_retry}
      homeHref="/dashboard"
    />
  )
}

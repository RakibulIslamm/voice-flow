"use client"

import { useEffect } from "react"

import { ErrorScreen } from "@/components/error-screen"

export default function TalkError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error("[talk/error]", error)
  }, [error])

  return (
    <ErrorScreen
      title="This agent isn't reachable right now."
      description="We couldn't load this voice agent. The owner may be reconfiguring it — please try again shortly."
      digest={error.digest}
      onRetry={unstable_retry}
    />
  )
}

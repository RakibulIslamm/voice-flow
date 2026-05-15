"use client"

import { useEffect } from "react"

/**
 * Catches errors thrown in the root layout itself. Next.js renders this
 * INSTEAD of the root layout, so it must include <html> and <body>.
 *
 * Keep this dependency-free (no Tailwind, no shadcn) — if the root layout
 * crashed, the design system may have crashed with it.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error("[global-error]", error)
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a0a",
          color: "#fafafa",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: 480, textAlign: "center" }}>
          <p
            style={{
              fontSize: 12,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              color: "#a3a3a3",
              margin: 0,
            }}
          >
            VoiceFlow
          </p>
          <h1
            style={{
              margin: "12px 0 8px",
              fontSize: 28,
              fontWeight: 600,
              lineHeight: 1.2,
            }}
          >
            Something went wrong.
          </h1>
          <p style={{ color: "#a3a3a3", lineHeight: 1.5 }}>
            We hit an unexpected error. The team has been notified — try again
            in a moment.
          </p>
          {error.digest ? (
            <p
              style={{
                marginTop: 16,
                fontFamily: "ui-monospace, SFMono-Regular, monospace",
                fontSize: 12,
                color: "#737373",
              }}
            >
              Error ID: {error.digest}
            </p>
          ) : null}
          <div style={{ marginTop: 24, display: "flex", gap: 8, justifyContent: "center" }}>
            <button
              type="button"
              onClick={unstable_retry}
              style={{
                padding: "8px 14px",
                background: "#fafafa",
                color: "#0a0a0a",
                border: 0,
                borderRadius: 8,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                padding: "8px 14px",
                background: "transparent",
                color: "#fafafa",
                border: "1px solid #404040",
                borderRadius: 8,
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              Go home
            </a>
          </div>
        </div>
      </body>
    </html>
  )
}

import { NextResponse } from "next/server"

import { env } from "@/lib/env"

/**
 * Validates the X-API-Key header against VOICE_SERVICE_API_KEY. Returns
 * `null` when the request is authorized, or a `NextResponse` to short-circuit
 * the route otherwise.
 *
 * In dev mode, requests are accepted if the env var simply isn't set — so
 * local voice-service work isn't blocked by missing config.
 */
export function requireServiceAuth(req: Request): NextResponse | null {
  const expected = env.VOICE_SERVICE_API_KEY
  const provided = req.headers.get("x-api-key")

  if (!expected) {
    if (env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          error: "API not configured",
          detail: "VOICE_SERVICE_API_KEY is not set on the server.",
        },
        { status: 503 },
      )
    }
    return null
  }

  if (provided !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return null
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...(extra ?? {}) }, { status })
}

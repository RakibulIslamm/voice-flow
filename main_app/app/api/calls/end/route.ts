import { NextResponse } from "next/server"
import { isValidObjectId } from "mongoose"
import { z } from "zod"

import { jsonError, requireServiceAuth } from "@/lib/api-auth"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Call } from "@/lib/db/models"

const endSchema = z.object({
  callId: z.string().min(1),
  status: z
    .enum(["completed", "failed", "abandoned"])
    .default("completed"),
  outcome: z.string().max(120).optional(),
  summary: z.string().max(4000).optional(),
  endedAt: z.coerce.date().optional(),
})

export async function POST(req: Request) {
  const unauthorized = requireServiceAuth(req)
  if (unauthorized) return unauthorized

  const conn = await tryConnectMongoose()
  if (!conn) return jsonError("Database unavailable", 503)

  const body = await req.json().catch(() => null)
  const parsed = endSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError("Invalid payload", 400, {
      issues: parsed.error.flatten().fieldErrors,
    })
  }

  const { callId, status, outcome, summary, endedAt } = parsed.data
  if (!isValidObjectId(callId)) return jsonError("Invalid callId", 400)

  const existing = await Call.findById(callId).select({ startedAt: 1 }).lean<{
    startedAt?: Date
  }>()
  if (!existing) return jsonError("Call not found", 404)

  const endTs = endedAt ?? new Date()
  const durationSeconds = existing.startedAt
    ? Math.max(
        0,
        Math.round(
          (endTs.getTime() - new Date(existing.startedAt).getTime()) / 1000,
        ),
      )
    : undefined

  await Call.findByIdAndUpdate(callId, {
    status,
    endedAt: endTs,
    durationSeconds,
    outcome,
    summary,
  })

  return NextResponse.json({
    ok: true,
    callId,
    durationSeconds,
  })
}

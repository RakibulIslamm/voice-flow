import { NextResponse } from "next/server"
import { isValidObjectId } from "mongoose"
import { z } from "zod"

import { jsonError, requireServiceAuth } from "@/lib/api-auth"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, Call } from "@/lib/db/models"

const startSchema = z.object({
  agentId: z.string().min(1),
  channel: z.enum(["browser", "phone"]),
  externalCallId: z.string().min(1),
  callerInfo: z.record(z.string(), z.unknown()).optional(),
})

export async function POST(req: Request) {
  const unauthorized = requireServiceAuth(req)
  if (unauthorized) return unauthorized

  const conn = await tryConnectMongoose()
  if (!conn) return jsonError("Database unavailable", 503)

  const body = await req.json().catch(() => null)
  const parsed = startSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError("Invalid payload", 400, {
      issues: parsed.error.flatten().fieldErrors,
    })
  }

  const { agentId, channel, externalCallId, callerInfo } = parsed.data
  if (!isValidObjectId(agentId)) return jsonError("Invalid agentId", 400)

  const agent = (await Agent.findById(agentId).select({ userId: 1 }).lean()) as
    | { _id: unknown; userId: unknown }
    | null
  if (!agent) return jsonError("Agent not found", 404)

  // Idempotent — if a call with this externalCallId already exists, return it.
  const existing = (await Call.findOne({ externalCallId }).lean()) as
    | { _id: unknown }
    | null
  if (existing) {
    return NextResponse.json({ callId: String(existing._id), reused: true })
  }

  const doc = await Call.create({
    agentId,
    userId: String(agent.userId),
    channel,
    externalCallId,
    callerInfo,
    startedAt: new Date(),
    status: "in-progress",
    transcript: [],
    toolCalls: [],
  })

  return NextResponse.json({ callId: String(doc._id), reused: false })
}

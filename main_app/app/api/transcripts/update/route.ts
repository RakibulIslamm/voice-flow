import { NextResponse } from "next/server"
import { isValidObjectId } from "mongoose"
import { z } from "zod"

import { jsonError, requireServiceAuth } from "@/lib/api-auth"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Call } from "@/lib/db/models"

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1),
  timestamp: z.coerce.date().optional(),
})

const updateSchema = z.object({
  callId: z.string().min(1),
  turns: z.array(turnSchema).min(1),
})

export async function POST(req: Request) {
  const unauthorized = requireServiceAuth(req)
  if (unauthorized) return unauthorized

  const conn = await tryConnectMongoose()
  if (!conn) return jsonError("Database unavailable", 503)

  const body = await req.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError("Invalid payload", 400, {
      issues: parsed.error.flatten().fieldErrors,
    })
  }

  const { callId, turns } = parsed.data
  if (!isValidObjectId(callId)) return jsonError("Invalid callId", 400)

  const normalized = turns.map((t) => ({
    role: t.role,
    content: t.content,
    timestamp: t.timestamp ?? new Date(),
  }))

  const updated = await Call.findByIdAndUpdate(
    callId,
    { $push: { transcript: { $each: normalized } } },
    { new: true, projection: { transcript: 1 } },
  ).lean<{ transcript?: { role: string; content: string; timestamp: Date }[] }>()

  if (!updated) return jsonError("Call not found", 404)

  return NextResponse.json({ turns: updated.transcript?.length ?? 0 })
}

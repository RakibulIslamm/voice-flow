import { NextResponse } from "next/server"
import { isValidObjectId } from "mongoose"
import { z } from "zod"

import { jsonError, requireServiceAuth } from "@/lib/api-auth"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Call, Capture } from "@/lib/db/models"

const toolSchema = z.object({
  callId: z.string().min(1),
  input: z.record(z.string(), z.unknown()).default({}),
  output: z.record(z.string(), z.unknown()).optional(),
})

const TOOL_TO_CAPTURE_TYPE: Record<string, "appointment" | "reservation" | "lead" | "callback-request"> = {
  book_appointment: "appointment",
  "book-appointment": "appointment",
  book_reservation: "reservation",
  "book-reservation": "reservation",
  log_lead: "lead",
  "log-lead": "lead",
  request_callback: "callback-request",
  "request-callback": "callback-request",
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ toolName: string }> },
) {
  const unauthorized = requireServiceAuth(req)
  if (unauthorized) return unauthorized

  const conn = await tryConnectMongoose()
  if (!conn) return jsonError("Database unavailable", 503)

  const { toolName } = await ctx.params
  const body = await req.json().catch(() => null)
  const parsed = toolSchema.safeParse(body)
  if (!parsed.success) {
    return jsonError("Invalid payload", 400, {
      issues: parsed.error.flatten().fieldErrors,
    })
  }

  const { callId, input, output } = parsed.data
  if (!isValidObjectId(callId)) return jsonError("Invalid callId", 400)

  const call = (await Call.findById(callId)
    .select({ agentId: 1, userId: 1 })
    .lean()) as
    | { _id: unknown; agentId: unknown; userId: unknown }
    | null
  if (!call) return jsonError("Call not found", 404)

  const timestamp = new Date()
  await Call.findByIdAndUpdate(callId, {
    $push: {
      toolCalls: {
        name: toolName,
        input,
        output,
        timestamp,
      },
    },
  })

  // Tool calls that create captures are auto-promoted into the Capture
  // collection so they show up in the dashboard without further work.
  const captureType = TOOL_TO_CAPTURE_TYPE[toolName]
  let captureId: string | undefined
  if (captureType) {
    const capture = await Capture.create({
      callId,
      agentId: String(call.agentId),
      userId: String(call.userId),
      type: captureType,
      data: { ...input, ...(output ?? {}) },
    })
    captureId = String(capture._id)
  }

  return NextResponse.json({
    ok: true,
    toolName,
    captureId,
    timestamp,
  })
}

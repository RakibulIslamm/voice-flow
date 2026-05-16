import { tool } from "ai"
import { z } from "zod"

import { nextApi } from "../lib/next-api-client.js"
import type { ToolExecutionContext } from "../types.js"

export function bookAppointmentTool(ctx: ToolExecutionContext) {
  return tool({
    description:
      "Book the dental / medical appointment after confirming date, time, and reason with the caller.",
    inputSchema: z.object({
      caller_name: z.string().min(1),
      phone: z.string().min(7),
      date: z.string().describe("ISO date like 2026-06-12"),
      time: z.string().describe("24h time like 14:30"),
      reason: z.string().min(1),
    }),
    execute: async (input) => {
      const result = await nextApi.invokeTool("book_appointment", ctx.callId, input)
      return {
        booked: true,
        captureId: result.captureId,
        confirmation: `Confirmed for ${input.date} at ${input.time}`,
      }
    },
  })
}

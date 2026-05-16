import { tool } from "ai"
import { z } from "zod"

import { nextApi } from "../lib/next-api-client.js"
import type { ToolExecutionContext } from "../types.js"

export function bookReservationTool(ctx: ToolExecutionContext) {
  return tool({
    description:
      "Book a restaurant reservation after confirming date, time, party size, and any special requests.",
    inputSchema: z.object({
      caller_name: z.string().min(1),
      phone: z.string().min(7),
      date: z.string().describe("ISO date like 2026-06-12"),
      time: z.string().describe("24h time like 19:30"),
      party_size: z.number().int().min(1).max(20),
      special_requests: z.string().optional(),
    }),
    execute: async (input) => {
      const result = await nextApi.invokeTool("book_reservation", ctx.callId, input)
      return {
        booked: true,
        captureId: result.captureId,
        confirmation: `Reservation for ${input.party_size} on ${input.date} at ${input.time}`,
      }
    },
  })
}

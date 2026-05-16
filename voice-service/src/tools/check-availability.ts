import { tool } from "ai"
import { z } from "zod"

import { nextApi } from "../lib/next-api-client.js"
import type { ToolExecutionContext } from "../types.js"

export function checkAvailabilityTool(ctx: ToolExecutionContext) {
  return tool({
    description:
      "Check whether a given date (and optional time / party size) has open availability. Use before suggesting a slot to the caller.",
    inputSchema: z.object({
      date: z.string().describe("ISO date like 2026-06-12"),
      time: z
        .string()
        .optional()
        .describe("24h time like 19:30, only if relevant"),
      party_size: z
        .number()
        .int()
        .min(1)
        .max(20)
        .optional()
        .describe("Number of people, only for restaurants"),
    }),
    execute: async (input) => {
      const result = await nextApi.invokeTool(
        "check_availability",
        ctx.callId,
        input,
      )
      return {
        // In Phase 4 the Next.js side will hit a real calendar — for now we
        // optimistically return "available" so the demo flow completes.
        available: true,
        ...result,
      }
    },
  })
}

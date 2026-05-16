import { tool } from "ai"
import { z } from "zod"

import { nextApi } from "../lib/next-api-client.js"
import type { ToolExecutionContext } from "../types.js"

export function logLeadTool(ctx: ToolExecutionContext) {
  return tool({
    description:
      "Capture a qualified lead after asking about use case, company size, timeline, and budget. Always collect name and email before calling.",
    inputSchema: z.object({
      name: z.string().min(1),
      company: z.string().optional(),
      email: z.email(),
      phone: z.string().optional(),
      use_case: z.string().optional(),
      company_size: z.string().optional(),
      timeline: z.string().optional(),
      budget_range: z.string().optional(),
      notes: z.string().optional(),
    }),
    execute: async (input) => {
      const result = await nextApi.invokeTool("log_lead", ctx.callId, input)
      return {
        logged: true,
        captureId: result.captureId,
        message: "Lead saved — a human will follow up within 24 hours.",
      }
    },
  })
}

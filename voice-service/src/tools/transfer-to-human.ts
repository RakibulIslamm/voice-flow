import { tool } from "ai"
import { z } from "zod"

import { nextApi } from "../lib/next-api-client.js"
import type { ToolExecutionContext } from "../types.js"

export function transferToHumanTool(ctx: ToolExecutionContext) {
  return tool({
    description:
      "Escalate the call to a human teammate. Use for emergencies, complaints, complex special requests, or anything outside your scope.",
    inputSchema: z.object({
      reason: z.string().min(1).describe("Short reason for the handoff — used in the dashboard."),
    }),
    execute: async (input) => {
      const result = await nextApi.invokeTool("transfer_to_human", ctx.callId, input)
      return {
        transferred: true,
        captureId: result.captureId,
        message:
          "Connecting you to a human now. If you get disconnected, we'll follow up shortly.",
      }
    },
  })
}

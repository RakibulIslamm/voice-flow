import { NextResponse } from "next/server"

import { jsonError, requireServiceAuth } from "@/lib/api-auth"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, type AgentDoc } from "@/lib/db/models"
import { getTemplate } from "@/lib/agents/templates"

export async function GET(
  req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const unauthorized = requireServiceAuth(req)
  if (unauthorized) return unauthorized

  const conn = await tryConnectMongoose()
  if (!conn) return jsonError("Database unavailable", 503)

  const { slug } = await ctx.params
  const agent = (await Agent.findOne({
    "channels.browser.publicSlug": slug,
    "channels.browser.enabled": true,
    status: "active",
  })
    .lean()
    .exec()) as (AgentDoc & { _id: unknown; userId: unknown }) | null

  if (!agent) return jsonError("Agent not found", 404)

  const template = getTemplate(agent.template)

  return NextResponse.json({
    id: String(agent._id),
    userId: String(agent.userId),
    name: agent.name,
    businessName: agent.businessName,
    template: agent.template,
    greeting: agent.greeting,
    systemPrompt: agent.systemPrompt,
    voiceId: agent.voiceId,
    faq: agent.faq ?? [],
    tools: template.tools,
    channels: {
      browser: {
        enabled: agent.channels?.browser?.enabled ?? false,
        slug: agent.channels?.browser?.publicSlug,
      },
    },
  })
}

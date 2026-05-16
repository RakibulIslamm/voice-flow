import { randomUUID } from "node:crypto"

import Fastify from "fastify"
import websocket from "@fastify/websocket"

import { BrowserChannel } from "./channels/browser.js"
import { config, features, allRealtimeReady } from "./lib/config.js"
import { nextApi } from "./lib/next-api-client.js"
import { runVoicePipeline } from "./pipeline/voice-pipeline.js"
import type { AgentConfig } from "./types.js"

const startedAt = Date.now()

async function main() {
  const fastify = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      transport:
        config.NODE_ENV !== "production"
          ? { target: "pino-pretty", options: { colorize: true } }
          : undefined,
    },
    trustProxy: true,
  })

  await fastify.register(websocket, {
    options: { maxPayload: 4 * 1024 * 1024 }, // 4 MB / frame is plenty for audio chunks
  })

  fastify.get("/health", async () => ({
    status: "ok",
    version: process.env.npm_package_version ?? "0.1.0",
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    realtimeReady: allRealtimeReady,
    features,
  }))

  fastify.get(
    "/browser",
    { websocket: true },
    async (socket, req) => {
      const url = new URL(req.url, `http://${req.headers.host}`)
      const agentSlug = url.searchParams.get("agentSlug")

      if (!agentSlug) {
        sendAndClose(socket, { type: "error", message: "agentSlug required" })
        return
      }

      // Fetch agent + start the call record up-front. If either fails the
      // browser sees a clean error message instead of a hanging WS.
      let agent: AgentConfig
      try {
        agent = await nextApi.fetchAgentBySlug(agentSlug)
      } catch (err) {
        fastify.log.warn({ err: (err as Error).message, agentSlug }, "agent fetch failed")
        sendAndClose(socket, {
          type: "error",
          message: "Agent unavailable. The owner may have paused or deleted it.",
        })
        return
      }

      const externalCallId = `br-${randomUUID()}`
      let callId = externalCallId
      try {
        const result = await nextApi.startCall({
          agentId: agent.id,
          channel: "browser",
          externalCallId,
          callerInfo: {
            userAgent: req.headers["user-agent"] ?? null,
            ip: req.ip,
          },
        })
        callId = result.callId
      } catch (err) {
        fastify.log.warn(
          { err: (err as Error).message, agentSlug },
          "start call failed — continuing without DB record",
        )
      }

      const channel = new BrowserChannel(socket as never, {
        externalCallId: callId,
        agentId: agent.id,
        channel: "browser",
        callerInfo: { agentSlug },
      })

      await channel.sendControl?.({ type: "call_id", callId })

      try {
        await runVoicePipeline(channel, agent)
      } catch (err) {
        fastify.log.error({ err: (err as Error).message }, "pipeline failed")
        await channel
          .sendControl?.({
            type: "error",
            message: "Voice pipeline failed to start. Check service logs.",
          })
          .catch(() => {})
        await channel.close()
      }
    },
  )

  // ---------------------------------------------------------------------------
  //  Future: Twilio Media Streams. Architecture is ready — uncomment, finish
  //  the TwilioChannel implementation, and add the TwiML endpoint in Next.js.
  //
  //  fastify.get("/twilio", { websocket: true }, async (socket, req) => {
  //    const url = new URL(req.url, `http://${req.headers.host}`)
  //    const agentId = url.searchParams.get("agentId")
  //    if (!agentId) return socket.close(1008, "agentId required")
  //
  //    const agent = await nextApi.fetchAgentById(agentId)
  //    const channel = new TwilioChannel({
  //      socket,
  //      metadata: {
  //        externalCallId: `tw-${randomUUID()}`,
  //        agentId,
  //        channel: "phone",
  //        callerInfo: {},
  //      },
  //    })
  //    await runVoicePipeline(channel, agent)
  //  })
  // ---------------------------------------------------------------------------

  fastify.setErrorHandler((err: unknown, req, reply) => {
    const message = err instanceof Error ? err.message : String(err)
    req.log.error({ err: message }, "request failed")
    if (!reply.sent) {
      reply.status(500).send({ error: "Internal error" })
    }
  })

  await fastify.listen({ port: config.PORT, host: config.HOST })
  fastify.log.info(
    `voice-service ready on ${config.HOST}:${config.PORT} (realtime: ${allRealtimeReady})`,
  )
}

function sendAndClose(socket: { send?: (data: string) => void; close?: () => void }, message: unknown) {
  try {
    socket.send?.(JSON.stringify(message))
    socket.close?.()
  } catch {
    // ignored
  }
}

main().catch((err) => {
  console.error("[voice-service] fatal:", err)
  process.exit(1)
})

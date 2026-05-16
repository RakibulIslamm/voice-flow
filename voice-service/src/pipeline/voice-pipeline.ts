import type { VoiceChannel } from "../channels/types.js"
import type { AgentConfig } from "../types.js"
import { getToolsForTemplate } from "../tools/index.js"
import { pushTranscript, triggerCallSummary } from "../lib/next-api-client.js"
import { createSTT } from "./stt.js"
import { createTTS } from "./tts.js"
import { createLLMAgent } from "./llm.js"

/**
 * The channel-agnostic voice pipeline.
 *
 * This function knows NOTHING about browsers, Twilio, SIP, or any other
 * transport — it only talks to the VoiceChannel interface. Adding a new
 * channel (e.g. Twilio Media Streams) doesn't change a single line here.
 */
export async function runVoicePipeline(
  channel: VoiceChannel,
  agentConfig: AgentConfig,
): Promise<void> {
  const callId = channel.metadata.externalCallId

  // 1. TTS in the channel's preferred output format.
  const tts = await createTTS({
    format: channel.outputFormat,
    voiceId: agentConfig.voiceId,
    onAudio: async (audioChunk) => {
      await channel.sendAudioOut(audioChunk)
    },
    onError: (err) => {
      console.error("[pipeline] tts error:", err)
      channel.sendControl?.({ type: "error", message: err.message }).catch(() => {})
    },
  })

  // 2. LLM with tools from the agent's template.
  const llm = createLLMAgent({
    systemPrompt: agentConfig.systemPrompt,
    tools: getToolsForTemplate(agentConfig.template, {
      callId,
      agentId: agentConfig.id,
    }),
    onToken: (token) => tts.send(token),
    onComplete: async (fullText) => {
      tts.flush()
      await pushTranscript(callId, "assistant", fullText)
      await channel.sendControl?.({
        type: "transcript",
        role: "assistant",
        content: fullText,
      })
    },
    onStatusChange: async (state) => {
      await channel.sendControl?.({ type: "status", state })
    },
    onToolCall: (name, input) => {
      channel.sendControl?.({ type: "tool_call", name, input }).catch(() => {})
    },
    onError: (err) => {
      console.error("[pipeline] llm error:", err)
      channel.sendControl?.({ type: "error", message: err.message }).catch(() => {})
    },
  })

  // 3. STT in the channel's input format.
  const stt = await createSTT({
    format: channel.inputFormat,
    onPartial: (text) => {
      channel.sendControl?.({
        type: "transcript",
        role: "user",
        content: text,
        partial: true,
      }).catch(() => {})
    },
    onFinal: async (text) => {
      await channel.sendControl?.({
        type: "transcript",
        role: "user",
        content: text,
      })
      await pushTranscript(callId, "user", text)
      await llm.send(text)
    },
    onError: (err) => {
      console.error("[pipeline] stt error:", err)
      channel.sendControl?.({ type: "error", message: err.message }).catch(() => {})
    },
  })

  // 4. Wire channel input → STT.
  channel.onAudioIn((chunk) => stt.send(chunk))

  // 5. Cleanup on close.
  channel.onClose(async () => {
    try {
      await stt.close()
    } catch (err) {
      console.warn("[pipeline] stt close:", (err as Error).message)
    }
    try {
      await tts.close()
    } catch (err) {
      console.warn("[pipeline] tts close:", (err as Error).message)
    }
    try {
      await llm.close()
    } catch (err) {
      console.warn("[pipeline] llm close:", (err as Error).message)
    }
    await triggerCallSummary(callId)
  })

  // 6. AI speaks first — send the greeting.
  await channel.sendControl?.({ type: "status", state: "speaking" })
  await channel.sendControl?.({
    type: "transcript",
    role: "assistant",
    content: agentConfig.greeting,
  })
  await pushTranscript(callId, "assistant", agentConfig.greeting)
  tts.send(agentConfig.greeting)
  tts.flush()
  await channel.sendControl?.({ type: "status", state: "listening" })
}

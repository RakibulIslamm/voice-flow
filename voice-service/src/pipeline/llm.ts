import { createOpenAI } from "@ai-sdk/openai"
import { stepCountIs, streamText, type ModelMessage, type ToolSet } from "ai"

import { config } from "../lib/config.js"

export type LLMStatus = "idle" | "thinking" | "speaking"

export type LLMOptions = {
  systemPrompt: string
  tools: ToolSet
  /** Token callback — forwarded to TTS. */
  onToken: (token: string) => void
  /** Full assistant text when the turn completes. */
  onComplete: (fullText: string) => Promise<void> | void
  onStatusChange: (status: LLMStatus) => Promise<void> | void
  onToolCall?: (name: string, input: unknown) => void
  onError?: (err: Error) => void
}

export type LLMHandle = {
  send(userText: string): Promise<void>
  close(): Promise<void>
}

export function createLLMAgent(options: LLMOptions): LLMHandle {
  if (!config.OPENROUTER_API_KEY) {
    options.onError?.(
      new Error("OPENROUTER_API_KEY missing — voice pipeline will not generate replies."),
    )
    return {
      async send() {},
      async close() {},
    }
  }

  const provider = createOpenAI({
    apiKey: config.OPENROUTER_API_KEY,
    baseURL: config.OPENROUTER_BASE_URL,
  })

  const messages: ModelMessage[] = []
  let busy = false
  let closed = false

  async function runTurn(userText: string) {
    if (closed) return
    if (busy) {
      // Drop overlapping interim transcripts — the next final will trigger.
      return
    }
    busy = true

    messages.push({ role: "user", content: userText })
    await options.onStatusChange("thinking")

    let assistantText = ""
    let startedStreaming = false

    try {
      const result = streamText({
        model: provider(config.LLM_MODEL),
        system: options.systemPrompt,
        messages,
        tools: options.tools,
        stopWhen: stepCountIs(5),
      })

      for await (const part of result.fullStream) {
        if (closed) break
        if (part.type === "text-delta") {
          const delta =
            "text" in part && typeof part.text === "string"
              ? part.text
              : "delta" in part && typeof (part as { delta?: string }).delta === "string"
                ? (part as { delta: string }).delta
                : ""
          if (!startedStreaming) {
            startedStreaming = true
            await options.onStatusChange("speaking")
          }
          assistantText += delta
          options.onToken(delta)
        } else if (part.type === "tool-call") {
          options.onToolCall?.(part.toolName, part.input)
        } else if (part.type === "error") {
          const err =
            "error" in part && part.error instanceof Error
              ? part.error
              : new Error("LLM stream error")
          options.onError?.(err)
        }
      }

      // Capture the full assistant turn (including any tool calls) back into history.
      const completedMessages = await result.response
      for (const m of completedMessages.messages) {
        messages.push(m)
      }

      if (assistantText.trim()) {
        await options.onComplete(assistantText)
      }
    } catch (err) {
      console.error("[llm] turn failed:", err)
      options.onError?.(err as Error)
    } finally {
      busy = false
      await options.onStatusChange("idle")
    }
  }

  return {
    async send(userText) {
      const text = userText.trim()
      if (!text) return
      await runTurn(text)
    },
    async close() {
      closed = true
      messages.length = 0
    },
  }
}

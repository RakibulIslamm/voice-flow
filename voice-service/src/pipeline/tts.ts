import WebSocket from "ws"

import { config } from "../lib/config.js"
import type { AudioChunk, AudioFormat } from "../channels/types.js"

const TURBO_MODEL = "eleven_turbo_v2_5"
const BATCH_CHAR_LIMIT = 30
const BATCH_PUNCTUATION = /[.!?,;:\n]/

export type TTSOptions = {
  format: AudioFormat
  voiceId: string
  onAudio: (chunk: AudioChunk) => Promise<void> | void
  onError?: (err: Error) => void
}

export type TTSHandle = {
  /** Append text. The handle buffers up small fragments before sending so audio
   * is generated in natural-sounding phrases instead of token-by-token. */
  send(text: string): void
  /** Force-flush any buffered text. Called between utterances. */
  flush(): void
  close(): Promise<void>
}

function outputFormatParam(format: AudioFormat): string {
  if (format.codec === "mp3" && format.sampleRate === 44100) return "mp3_44100_128"
  if (format.codec === "mulaw" && format.sampleRate === 8000) return "ulaw_8000"
  if (format.codec === "pcm16" && format.sampleRate === 16000) return "pcm_16000"
  if (format.codec === "pcm16" && format.sampleRate === 22050) return "pcm_22050"
  if (format.codec === "pcm16" && format.sampleRate === 24000) return "pcm_24000"
  if (format.codec === "pcm16" && format.sampleRate === 44100) return "pcm_44100"
  // Default fallback that browsers can play out of the box.
  return "mp3_44100_128"
}

export async function createTTS(options: TTSOptions): Promise<TTSHandle> {
  if (!config.ELEVENLABS_API_KEY) {
    options.onError?.(
      new Error("ELEVENLABS_API_KEY missing — voice pipeline will not synthesize speech."),
    )
    return {
      send() {},
      flush() {},
      async close() {},
    }
  }

  const outputFormat = outputFormatParam(options.format)
  const url =
    `wss://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(options.voiceId)}/stream-input` +
    `?model_id=${TURBO_MODEL}` +
    `&output_format=${outputFormat}` +
    `&auto_mode=true`

  const ws = new WebSocket(url, {
    headers: {
      "xi-api-key": config.ELEVENLABS_API_KEY,
    },
  })

  let opened = false
  let closed = false
  const sendQueue: string[] = []
  let buffer = ""
  let flushTimer: NodeJS.Timeout | null = null

  const ready = new Promise<void>((resolve, reject) => {
    ws.once("open", () => {
      // Initial frame establishes the session voice settings.
      ws.send(
        JSON.stringify({
          text: " ",
          voice_settings: { stability: 0.5, similarity_boost: 0.8 },
          generation_config: { chunk_length_schedule: [120, 160, 250, 290] },
        }),
      )
      opened = true
      for (const text of sendQueue) {
        ws.send(JSON.stringify({ text, try_trigger_generation: true }))
      }
      sendQueue.length = 0
      resolve()
    })
    ws.once("error", (err) => {
      if (!opened) reject(err)
      options.onError?.(err)
    })
  })

  ws.on("message", (data) => {
    try {
      const text =
        typeof data === "string"
          ? data
          : data instanceof Buffer
            ? data.toString("utf8")
            : Buffer.from(data as ArrayBuffer).toString("utf8")
      const msg = JSON.parse(text) as {
        audio?: string | null
        isFinal?: boolean
        error?: string
      }
      if (msg.error) {
        options.onError?.(new Error(`ElevenLabs: ${msg.error}`))
        return
      }
      if (msg.audio) {
        const buf = Buffer.from(msg.audio, "base64")
        void options.onAudio({ data: buf, timestamp: Date.now() })
      }
    } catch (err) {
      options.onError?.(err as Error)
    }
  })

  ws.on("close", () => {
    closed = true
  })

  try {
    await Promise.race([
      ready,
      new Promise<void>((_, reject) =>
        setTimeout(() => reject(new Error("ElevenLabs WS open timeout")), 8000),
      ),
    ])
  } catch (err) {
    options.onError?.(err as Error)
    return {
      send() {},
      flush() {},
      async close() {
        try {
          ws.close()
        } catch {
          // ignored
        }
      },
    }
  }

  function shouldFlush(text: string): boolean {
    if (text.length >= BATCH_CHAR_LIMIT) return true
    return BATCH_PUNCTUATION.test(text[text.length - 1] ?? "")
  }

  function sendNow(text: string) {
    if (!text) return
    if (!opened) {
      sendQueue.push(text)
      return
    }
    if (closed) return
    try {
      ws.send(JSON.stringify({ text: ensureTrailingSpace(text), try_trigger_generation: true }))
    } catch (err) {
      options.onError?.(err as Error)
    }
  }

  function flushBuffer() {
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    if (buffer.length === 0) return
    const text = buffer
    buffer = ""
    sendNow(text)
  }

  return {
    send(text: string) {
      if (!text) return
      buffer += text
      if (shouldFlush(buffer)) {
        flushBuffer()
      } else if (!flushTimer) {
        // Belt-and-suspenders flush so trailing fragments don't linger.
        flushTimer = setTimeout(flushBuffer, 350)
      }
    },
    flush() {
      flushBuffer()
    },
    async close() {
      flushBuffer()
      if (closed) return
      try {
        ws.send(JSON.stringify({ text: "" })) // end-of-stream marker
      } catch {
        // ignored
      }
      try {
        ws.close()
      } catch {
        // ignored
      }
    },
  }
}

function ensureTrailingSpace(text: string): string {
  return text.endsWith(" ") ? text : `${text} `
}

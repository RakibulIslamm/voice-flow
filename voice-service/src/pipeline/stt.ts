import { DeepgramClient } from "@deepgram/sdk"

import { config } from "../lib/config.js"
import type { AudioChunk, AudioFormat } from "../channels/types.js"

export type STTHandle = {
  send(chunk: AudioChunk): void
  finalize(): void
  close(): Promise<void>
}

export type STTOptions = {
  format: AudioFormat
  onPartial?: (text: string) => void
  onFinal: (text: string) => void
  onError?: (err: Error) => void
}

/**
 * Returns Deepgram-compatible encoding/sample_rate, or `undefined` for
 * container formats (WebM-Opus) where Deepgram auto-detects from the bytes.
 */
function deepgramParams(format: AudioFormat): {
  encoding?: string
  sample_rate?: number
} {
  switch (format.codec) {
    case "opus":
      return { encoding: "opus", sample_rate: format.sampleRate }
    case "mulaw":
      return { encoding: "mulaw", sample_rate: format.sampleRate }
    case "pcm16":
      return { encoding: "linear16", sample_rate: format.sampleRate }
    case "webm-opus":
    case "mp3":
    default:
      // Auto-detect from container.
      return {}
  }
}

export async function createSTT(options: STTOptions): Promise<STTHandle> {
  if (!config.DEEPGRAM_API_KEY) {
    options.onError?.(
      new Error("DEEPGRAM_API_KEY missing — voice pipeline will not transcribe."),
    )
    return {
      send() {},
      finalize() {},
      async close() {},
    }
  }

  const client = new DeepgramClient({ apiKey: config.DEEPGRAM_API_KEY })

  const params = deepgramParams(options.format)
  const connection = await client.listen.v1.connect({
    Authorization: `Token ${config.DEEPGRAM_API_KEY}`,
    model: "nova-3",
    language: "en",
    interim_results: "true",
    smart_format: "true",
    endpointing: 300,
    utterance_end_ms: 1000,
    ...(params.encoding ? { encoding: params.encoding } : {}),
    ...(params.sample_rate ? { sample_rate: params.sample_rate } : {}),
  })

  let closed = false
  const queued: Buffer[] = []
  let opened = false
  let chunksReceived = 0
  let bytesReceived = 0
  let lastDeepgramAt = 0
  const logEvery = 25 // ~5s of chunks at 200ms each

  connection.on("open", () => {
    opened = true
    console.log("[stt] deepgram socket open")
    // Flush anything that arrived before we were ready.
    while (queued.length > 0) {
      const chunk = queued.shift()!
      try {
        connection.sendMedia(toArrayBuffer(chunk))
      } catch {
        // ignored — socket may have closed between checks
      }
    }
  })

  connection.on("message", (msg) => {
    if (msg.type !== "Results") return
    const alt = msg.channel?.alternatives?.[0]
    const text = alt?.transcript?.trim()
    lastDeepgramAt = Date.now()
    if (!text) return
    console.log(
      `[stt] ${msg.is_final ? "FINAL" : "partial"}: ${JSON.stringify(text)}`,
    )
    if (msg.is_final) options.onFinal(text)
    else options.onPartial?.(text)
  })

  connection.on("error", (err) => {
    console.error("[stt] socket error:", err)
    options.onError?.(err instanceof Error ? err : new Error(String(err)))
  })

  connection.on("close", () => {
    closed = true
  })

  connection.connect()

  // KeepAlive every 8s — Deepgram closes idle sockets at 10s.
  const keepAlive = setInterval(() => {
    if (closed) return
    try {
      connection.sendKeepAlive({ type: "KeepAlive" })
    } catch {
      // ignored
    }
  }, 8000)

  return {
    send(chunk) {
      if (closed) return
      chunksReceived++
      bytesReceived += chunk.data.length
      if (chunksReceived % logEvery === 0) {
        const idleMs = lastDeepgramAt ? Date.now() - lastDeepgramAt : -1
        console.log(
          `[stt] sent ${chunksReceived} chunks / ${bytesReceived} bytes; idle since last Deepgram event: ${idleMs}ms`,
        )
      }
      if (!opened) {
        queued.push(chunk.data)
        return
      }
      try {
        connection.sendMedia(toArrayBuffer(chunk.data))
      } catch (err) {
        console.warn("[stt] send failed:", (err as Error).message)
      }
    },
    finalize() {
      if (closed) return
      try {
        connection.sendFinalize({ type: "Finalize" })
      } catch {
        // ignored
      }
    },
    async close() {
      if (closed) return
      closed = true
      clearInterval(keepAlive)
      try {
        connection.sendCloseStream({ type: "CloseStream" })
      } catch {
        // ignored
      }
      try {
        connection.close()
      } catch {
        // ignored
      }
    },
  }
}

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  // Slice into a fresh ArrayBuffer the SDK can own.
  const ab = new ArrayBuffer(buf.byteLength)
  new Uint8Array(ab).set(buf)
  return ab
}

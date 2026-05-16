import type { WebSocket } from "ws"

import type {
  AudioChunk,
  AudioFormat,
  CallMetadata,
  ControlMessage,
  VoiceChannel,
} from "./types.js"

type InboundMessage =
  | { type: "audio"; data: string }
  | { type: "stop" }
  | { type: "ping" }

/**
 * BrowserChannel — implements the VoiceChannel contract over a single
 * WebSocket connection from a web browser.
 *
 * Wire protocol (JSON over WS, both directions):
 *
 *   Browser → server:
 *     { "type": "audio", "data": "<base64 webm-opus chunk>" }
 *     { "type": "stop" }
 *
 *   Server → browser:
 *     { "type": "audio", "data": "<base64 mp3 chunk>", "format": "mp3_44100" }
 *     { "type": "transcript", "role": "user" | "assistant", "content": "..." }
 *     { "type": "status", "state": "listening" | "thinking" | "speaking" }
 *     { "type": "tool_call", "name": "...", "input": {...} }
 *     { "type": "call_id", "callId": "..." }
 *     { "type": "error", "message": "..." }
 *
 * Input is WebM-Opus chunks from the browser's MediaRecorder. We hand the
 * raw bytes to Deepgram, which auto-detects the container.
 *
 * Output is MP3 (not raw Opus) because raw Opus packets aren't playable in
 * the browser without a container or a custom decoder. MP3 streams cleanly
 * via MediaSource on the client side.
 */
export class BrowserChannel implements VoiceChannel {
  readonly inputFormat: AudioFormat = {
    // Raw PCM int16 at 16 kHz from the browser's AudioWorklet — Deepgram
    // accepts it with explicit `encoding=linear16, sample_rate=16000`, no
    // container parsing needed. Far more reliable than streaming WebM
    // chunks from MediaRecorder.
    codec: "pcm16",
    sampleRate: 16000,
    channels: 1,
  }
  readonly outputFormat: AudioFormat = {
    codec: "mp3",
    sampleRate: 44100,
    channels: 1,
  }
  readonly metadata: CallMetadata

  private socket: WebSocket
  private audioHandlers: Array<(chunk: AudioChunk) => void> = []
  private closeHandlers: Array<() => void> = []
  private closed = false

  constructor(socket: WebSocket, metadata: CallMetadata) {
    this.socket = socket
    this.metadata = metadata

    socket.on("message", (raw) => this.handleMessage(raw))
    socket.on("close", () => this.handleClose())
    socket.on("error", (err) => {
      this.sendControl?.({
        type: "error",
        message: `Channel error: ${err.message}`,
      }).catch(() => {})
      this.handleClose()
    })
  }

  private handleMessage(raw: unknown) {
    let parsed: InboundMessage
    try {
      const text =
        typeof raw === "string"
          ? raw
          : raw instanceof Buffer
            ? raw.toString("utf8")
            : Buffer.from(raw as ArrayBuffer).toString("utf8")
      parsed = JSON.parse(text) as InboundMessage
    } catch {
      return // ignore malformed traffic
    }

    if (parsed.type === "audio" && typeof parsed.data === "string") {
      const buffer = Buffer.from(parsed.data, "base64")
      const chunk: AudioChunk = { data: buffer, timestamp: Date.now() }
      for (const handler of this.audioHandlers) handler(chunk)
      return
    }

    if (parsed.type === "stop") {
      this.close().catch(() => {})
      return
    }

    // ping → ignored; presence keeps the WS alive
  }

  private handleClose() {
    if (this.closed) return
    this.closed = true
    for (const handler of this.closeHandlers) {
      try {
        handler()
      } catch (err) {
        console.error("[browser-channel] close handler threw:", err)
      }
    }
  }

  onAudioIn(handler: (chunk: AudioChunk) => void): void {
    this.audioHandlers.push(handler)
  }

  async sendAudioOut(chunk: AudioChunk): Promise<void> {
    if (this.closed || this.socket.readyState !== 1) return
    const payload = JSON.stringify({
      type: "audio",
      data: chunk.data.toString("base64"),
      format: `${this.outputFormat.codec}_${this.outputFormat.sampleRate}`,
    })
    this.socket.send(payload)
  }

  async sendControl(message: ControlMessage): Promise<void> {
    if (this.closed || this.socket.readyState !== 1) return
    this.socket.send(JSON.stringify(message))
  }

  onClose(handler: () => void): void {
    this.closeHandlers.push(handler)
    if (this.closed) handler()
  }

  async close(): Promise<void> {
    if (this.closed) return
    try {
      this.socket.close(1000, "session ended")
    } catch {
      // ignored
    }
    this.handleClose()
  }
}

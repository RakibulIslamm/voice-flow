/**
 * The VoiceChannel contract — the seam that keeps the AI pipeline ignorant of
 * how audio gets in or out. Every transport (browser WebSocket, Twilio Media
 * Streams, SIP, WhatsApp Voice) implements this interface; the pipeline
 * (stt → llm → tts) only ever talks to this surface.
 *
 * Adding a new channel = one file implementing this contract. The pipeline
 * does not change.
 */

export type AudioCodec = "opus" | "mulaw" | "pcm16" | "mp3" | "webm-opus"

export type AudioFormat = {
  codec: AudioCodec
  sampleRate: 8000 | 16000 | 22050 | 24000 | 44100 | 48000
  channels: 1
}

export type AudioChunk = {
  data: Buffer
  /** ms since epoch, captured when the chunk was produced */
  timestamp: number
}

export type CallMetadata = {
  externalCallId: string
  agentId: string
  channel: "browser" | "phone"
  callerInfo: Record<string, unknown>
}

export type ControlMessage =
  | { type: "transcript"; role: "user" | "assistant"; content: string; partial?: boolean }
  | { type: "status"; state: "listening" | "thinking" | "speaking" | "idle" }
  | { type: "error"; message: string }
  | { type: "tool_call"; name: string; input: unknown }
  | { type: "call_id"; callId: string }

export interface VoiceChannel {
  readonly inputFormat: AudioFormat
  readonly outputFormat: AudioFormat
  readonly metadata: CallMetadata

  /** Subscribe to incoming audio chunks from the caller. */
  onAudioIn(handler: (chunk: AudioChunk) => void): void

  /** Send synthesized audio back to the caller. */
  sendAudioOut(chunk: AudioChunk): Promise<void>

  /**
   * Send a control message — transcripts, status, etc. Optional because not
   * every transport has a side-channel for it (Twilio doesn't natively).
   */
  sendControl?(message: ControlMessage): Promise<void>

  /** Subscribe to channel close. */
  onClose(handler: () => void): void

  /** Tear down the channel. Idempotent. */
  close(): Promise<void>
}

/**
 * TwilioChannel — Phone channel via Twilio Media Streams.
 *
 * STATUS: Stub. Architecture is complete; implementation pending.
 *
 * To enable Twilio:
 *   1. Sign up at twilio.com, buy a phone number.
 *   2. Set env vars on the voice service: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN.
 *   3. Implement the methods below per Twilio Media Streams protocol:
 *      https://www.twilio.com/docs/voice/twiml/stream
 *   4. Uncomment the /twilio WS endpoint in src/index.ts.
 *   5. In the Next.js app, add /api/twilio/voice TwiML endpoint that returns:
 *
 *        <Response>
 *          <Connect>
 *            <Stream url="wss://voice.your-domain/twilio?agentId={id}" />
 *          </Connect>
 *        </Response>
 *
 *   6. Configure your Twilio number's voice webhook to that endpoint.
 *
 * The AI pipeline (stt.ts, llm.ts, tts.ts) does NOT change. This file is the
 * only place where the Twilio transport details live — the proof that the
 * channel-adapter pattern works.
 *
 * Twilio Media Streams audio format:
 *   - μ-law, 8 kHz, mono, base64-encoded over JSON
 *   - Inbound events: connected, start, media, mark, stop
 *   - Outbound events: media, mark, clear
 *
 * For inbound: parse `event === "media"` frames, base64-decode `media.payload`,
 * emit an AudioChunk (μ-law 8 kHz). Pass through to STT, which is configured
 * via the channel's inputFormat — no pipeline changes needed.
 *
 * For outbound: TTS produces μ-law 8 kHz from ElevenLabs (`ulaw_8000` output
 * format), we base64-encode and send as Twilio "media" frames.
 */

import type {
  AudioChunk,
  AudioFormat,
  CallMetadata,
  ControlMessage,
  VoiceChannel,
} from "./types.js"

type TwilioConstructorArgs = {
  /** The Fastify WebSocket connection passed by @fastify/websocket. */
  socket: unknown
  metadata: CallMetadata
}

export class TwilioChannel implements VoiceChannel {
  readonly inputFormat: AudioFormat = {
    codec: "mulaw",
    sampleRate: 8000,
    channels: 1,
  }
  readonly outputFormat: AudioFormat = {
    codec: "mulaw",
    sampleRate: 8000,
    channels: 1,
  }
  readonly metadata: CallMetadata

  constructor(_args: TwilioConstructorArgs) {
    this.metadata = _args.metadata
    throw new Error(
      "TwilioChannel is not yet implemented. See the file header in src/channels/twilio.ts for the 6-step activation guide. " +
        "The AI pipeline is ready — only this transport adapter needs work.",
    )
  }

  onAudioIn(_handler: (chunk: AudioChunk) => void): void {
    // TODO: parse Twilio JSON frames:
    //   if (event === "media") emit({ data: Buffer.from(media.payload, "base64"), timestamp: Date.now() })
  }

  async sendAudioOut(_chunk: AudioChunk): Promise<void> {
    // TODO: base64-encode μ-law buffer, send as:
    //   { event: "media", streamSid, media: { payload: "<base64>" } }
  }

  async sendControl(_message: ControlMessage): Promise<void> {
    // Twilio has no native control channel. For phone calls we send transcripts
    // and status to the dashboard via the Next.js API instead of through the
    // call's audio path.
  }

  onClose(_handler: () => void): void {
    // TODO: handle Twilio "stop" event + WebSocket close
  }

  async close(): Promise<void> {
    // TODO: cleanly close the WS, ack the call hangup
  }
}

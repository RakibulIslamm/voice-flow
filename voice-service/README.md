# voice-service

The real-time voice runtime for VoiceFlow. Holds long-lived WebSocket
connections, bridges audio between visitors and the AI pipeline (Deepgram →
Claude via OpenRouter → ElevenLabs), and persists transcripts & captures back
into the Next.js app.

This service is **deliberately separated** from the Next.js app — it runs on a
Contabo VPS (or any plain Linux host) behind Caddy, because Vercel doesn't host
stateful WebSocket workloads.

---

## The channel-adapter pattern

The architectural centerpiece. Every transport (browser, phone, SIP, WhatsApp
Voice) implements one interface, and the AI pipeline only ever talks to that
interface:

```
  src/channels/types.ts        ←  the contract
  src/channels/browser.ts      ←  WebSocket from a browser            (live)
  src/channels/twilio.ts       ←  Twilio Media Streams                (stub)

  src/pipeline/voice-pipeline.ts   ←  knows ZERO about transports
  src/pipeline/stt.ts          ←  Deepgram streaming
  src/pipeline/llm.ts          ←  OpenRouter / Claude with tools
  src/pipeline/tts.ts          ←  ElevenLabs WS streaming
  src/pipeline/audio-utils.ts  ←  μ-law / PCM helpers for Twilio
```

Adding a phone channel later is one file's worth of work: implement the four
methods in `src/channels/twilio.ts` per Twilio Media Streams' protocol, uncomment
the `/twilio` WS route in `src/index.ts`, point a Twilio number's voice webhook
at a TwiML endpoint in the Next.js app. **Not a single line of pipeline code
changes.**

---

## Wire protocol — `WS /browser`

URL: `wss://voice.your-domain/browser?agentSlug={slug}`

The agent slug is the auth token; it's URL-safe, embedded in the public talk
page, and the owner can pause / delete the agent if it's abused. No browser-side
API key is required.

### Client → server

```json
{ "type": "audio", "data": "<base64 webm-opus chunk>" }
{ "type": "stop" }
```

### Server → client

```json
{ "type": "call_id",   "callId": "..." }
{ "type": "status",    "state": "listening" | "thinking" | "speaking" | "idle" }
{ "type": "transcript", "role": "user" | "assistant", "content": "...", "partial": false }
{ "type": "audio",     "data": "<base64 mp3 chunk>", "format": "mp3_44100" }
{ "type": "tool_call", "name": "...", "input": {...} }
{ "type": "error",     "message": "..." }
```

Audio in is WebM-Opus from MediaRecorder; Deepgram autodetects the container.
Audio out is MP3 (44.1 kHz / 128 kbps) — the browser plays it via Media Source
Extensions, which is dead simple and works in every modern browser. Raw Opus
would need a custom decoder.

---

## Endpoints

| Method | Path        | Purpose                                                     |
| ------ | ----------- | ----------------------------------------------------------- |
| GET    | `/health`   | Liveness + readiness probe                                  |
| WS     | `/browser`  | Browser voice connections                                   |
| WS     | `/twilio`   | (commented) Future phone channel via Twilio Media Streams   |

`/health` returns `{ status, version, uptimeSeconds, realtimeReady, features }`
so you can see at a glance which vendor keys are wired up.

---

## Local development

```bash
cd voice-service
pnpm install
cp .env.example .env
# fill in DEEPGRAM_API_KEY, ELEVENLABS_API_KEY, OPENROUTER_API_KEY,
# VOICE_SERVICE_API_KEY, NEXT_API_URL
pnpm dev    # tsx watch — restart on save
```

The service listens on `0.0.0.0:8080`. Point the Next.js app at it by setting:

```dotenv
NEXT_PUBLIC_VOICE_SERVICE_WS_URL=ws://localhost:8080
VOICE_SERVICE_API_KEY=...same secret...
```

---

## Production deployment

See [`DEPLOY.md`](./DEPLOY.md) for the step-by-step Contabo + Docker + Caddy
recipe.

```bash
docker compose up -d --build
```

Caddy auto-handles HTTPS via Let's Encrypt **and** natively proxies WebSocket
upgrades — no extra directives.

---

## Environment variables

| Variable                  | Required? | Notes                                                       |
| ------------------------- | --------- | ----------------------------------------------------------- |
| `PORT`                    | no        | Default `8080`                                              |
| `HOST`                    | no        | Default `0.0.0.0`                                           |
| `NEXT_API_URL`            | yes       | URL of the Next.js app (`https://voiceflow.intellarch.dev`) |
| `VOICE_SERVICE_API_KEY`   | yes       | Shared secret with the Next.js app                          |
| `DEEPGRAM_API_KEY`        | yes       | Streaming STT                                               |
| `ELEVENLABS_API_KEY`      | yes       | Streaming TTS                                               |
| `OPENROUTER_API_KEY`      | yes       | LLM via OpenRouter (Claude Sonnet 4.6)                      |
| `LLM_MODEL`               | no        | Default `anthropic/claude-sonnet-4.6`                       |
| `OPENROUTER_BASE_URL`     | no        | Default `https://openrouter.ai/api/v1`                      |
| `LOG_LEVEL`               | no        | Pino level. Default `info`                                  |

If a key is missing, the service still boots — the pipeline degrades cleanly and
sends a clear `error` control message to the client so the browser UI shows a
helpful message instead of hanging.

---

## Why a separate service?

- **WebSockets need long-lived sockets.** Vercel functions are short-lived.
- **STT / LLM / TTS sockets need to stay open** for the duration of a call.
- **Phone integration via Twilio (future)** requires a public WebSocket
  endpoint Twilio can reach — that's just another channel adapter here.
- **Cost.** A Contabo VPS runs ~$5/mo; functions billed per second of WS time
  would be far more expensive.

The Next.js app stays serverless and lives on Vercel; the voice service stays
plain Node and lives on a VPS. Clean separation of concerns.

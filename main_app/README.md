# VoiceFlow

> Add an AI voice agent to your website in 60 seconds. Browser today, phone next.

VoiceFlow lets users configure an AI voice agent (dental receptionist, restaurant host, lead qualifier, custom) and serve it on a public URL. Visitors tap **Talk**, speak into their mic, and the agent responds in real time — transcribing with Deepgram, reasoning with Claude via OpenRouter, and speaking back with ElevenLabs.

The architecture is **channel-agnostic** from day one. The browser channel ships in Phase 3, and phone (Twilio Media Streams), SIP, and WhatsApp Voice are designed to plug in as additional adapters without changing the AI pipeline.

![Stack](https://img.shields.io/badge/Next.js-16-black) ![Auth.js](https://img.shields.io/badge/Auth.js-v5-green) ![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-1f5e3c) ![Claude](https://img.shields.io/badge/Claude-Sonnet%204.6-d97757) ![Deepgram](https://img.shields.io/badge/Deepgram-STT-0d9bff) ![ElevenLabs](https://img.shields.io/badge/ElevenLabs-TTS-000) ![Stripe](https://img.shields.io/badge/Stripe-Billing-635bff) ![Tailwind](https://img.shields.io/badge/Tailwind-v4-38bdf8)

---

## Architecture

```mermaid
flowchart LR
  subgraph Clients["Channels (pluggable)"]
    BR["Browser (implemented)"]
    PH["Phone via Twilio (designed)"]
    WA["WhatsApp Voice (designed)"]
  end

  subgraph VS["voice-service (Fastify + WS, Contabo)"]
    CH["VoiceChannel interface"]
    BRADAPT["BrowserChannel adapter"]
    PHADAPT["TwilioChannel adapter (future)"]
    PIPE["AI Pipeline — STT then LLM then TTS"]
    CH --> BRADAPT
    CH -.future.-> PHADAPT
    BRADAPT --> PIPE
    PHADAPT -.future.-> PIPE
  end

  subgraph Vendors["Real-time AI"]
    DG["Deepgram (streaming STT)"]
    OR["OpenRouter — Claude Sonnet 4.6"]
    EL["ElevenLabs (streaming TTS)"]
  end

  subgraph App["main_app (Next.js 16, Vercel)"]
    MARK["Landing, pricing, FAQ"]
    AUTH["Auth.js v5 (Resend + Google)"]
    DASH["Dashboard (agents, calls, captures)"]
    TALK["/talk/[slug] public agent page"]
    API["Route handlers (agents, billing, webhooks)"]
  end

  subgraph Data
    MDB[("MongoDB Atlas — Users, Agents, Calls, Captures")]
    STR["Stripe"]
    RES["Resend"]
  end

  BR -->|WSS| BRADAPT
  PH -.future.-> PHADAPT
  WA -.future.-> CH

  PIPE <--> DG
  PIPE <--> OR
  PIPE <--> EL

  TALK --> BR
  App <--> MDB
  AUTH <--> RES
  API <--> STR
```

**Key idea:** the `VoiceChannel` interface in `voice-service/` is the seam. BrowserChannel implements it today; TwilioChannel and others slot in later without touching the AI pipeline, the dashboard, or the data layer.

---

## Tech stack

| Layer | Tool |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19 |
| Language | TypeScript (strict) |
| Styling | Tailwind v4, shadcn/ui (`base-nova`) |
| Auth | Auth.js v5 (NextAuth) — Resend magic link + Google OAuth |
| Database | MongoDB Atlas + Mongoose 9 |
| Adapter | `@auth/mongodb-adapter` (raw mongo driver, separate from Mongoose) |
| LLM | OpenRouter → `anthropic/claude-sonnet-4.6` via Vercel AI SDK |
| STT | Deepgram streaming |
| TTS | ElevenLabs streaming |
| Billing | Stripe subscriptions |
| Email | Resend |
| Voice service | Fastify + WebSocket (separate process in `voice-service/`, deploys to Contabo VPS) |
| Hosting | Vercel (web), Contabo VPS (voice-service) |

All packages are installed at **latest** — no version pins in `package.json` (we let pnpm resolve).

---

## Local development

### 1. Prerequisites

- Node 20+, pnpm 10+
- A MongoDB Atlas cluster (free tier works) with a connection string
- Google OAuth credentials ([Google Cloud Console](https://console.cloud.google.com/apis/credentials))
- A Resend API key + verified sending domain
- API keys for Deepgram, ElevenLabs, Stripe, OpenRouter

### 2. Configure environment

```bash
cd main_app
cp .env.example .env.local
# fill in the values
```

Required for Phase 1 (auth + DB):

```dotenv
MONGODB_URI=mongodb+srv://...
AUTH_SECRET=$(openssl rand -base64 32)
AUTH_GOOGLE_ID=...
AUTH_GOOGLE_SECRET=...
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL="VoiceFlow <onboarding@yourdomain.com>"
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Google OAuth redirect URI: `http://localhost:3000/api/auth/callback/google`.

### 3. Run

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`. Sign in via Google or magic link → land on `/dashboard`.

### 4. Build

```bash
pnpm build
```

---

## Project layout

```
main_app/
├── app/
│   ├── page.tsx                     # landing
│   ├── sign-in/                     # Auth.js sign-in screen
│   ├── dashboard/                   # protected: agents, calls, captures
│   ├── talk/[slug]/                 # public agent page (voice UI lands in Phase 3)
│   └── api/auth/[...nextauth]/      # Auth.js route handler
├── auth.ts                          # NextAuth config
├── proxy.ts                         # Next.js 16 proxy (replaces middleware.ts)
├── lib/
│   ├── db/
│   │   ├── connect.ts               # Mongoose serverless connection cache
│   │   ├── mongo-client.ts          # raw MongoClient for the Auth adapter
│   │   └── models.ts                # User / Agent / Call / Capture
│   └── utils.ts
├── components/ui/                   # shadcn primitives
└── types/next-auth.d.ts             # Session.user.id + plan
```

> **Note on Next.js 16:** the `middleware.ts` convention has been renamed to `proxy.ts`. Auth wiring lives there (`export default auth(...)`). Edge runtime is no longer supported in proxy — it runs on Node, which is what Auth.js + Mongo need anyway.

---

## Data model (Phase 1)

- **User** — synced via Auth.js. Tracks `plan`, `stripeCustomerId`.
- **Agent** — `userId`, `template`, `businessName`, `voiceId`, `greeting`, `systemPrompt`, and a `channels` sub-document with `browser` + `phone` configs. Every agent automatically owns a `channels.browser.publicSlug`.
- **Call** — one conversation, regardless of channel. `channel: 'browser' | 'phone'`, `externalCallId`, transcript, tool calls, outcome, summary.
- **Capture** — leads / appointments / reservations / callback-requests extracted via tool calls during a call.

The `channel` discriminator on `Call` is the data-layer counterpart to the `VoiceChannel` interface: same shape across phone and browser, so dashboards don't care which channel produced the call.

---

## Roadmap

- ✅ **Phase 1** — Scaffold, Auth.js v5, MongoDB models, marketing page, dashboard shell.
- ⏳ **Phase 2** — Agent wizard, public `/talk/[slug]`, Stripe paywall.
- ⏳ **Phase 3** — Real-time browser voice (Deepgram + Claude + ElevenLabs) via the `voice-service/` WebSocket server.
- ⏳ **Phase 4** — Live call monitor, captures dashboard, analytics with recharts.
- 🛣️ **Phase 5** — Phone channel adapter via Twilio Media Streams.

---

## License

Private. © 2026 VoiceFlow.

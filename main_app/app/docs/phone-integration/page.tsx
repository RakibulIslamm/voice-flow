import Link from "next/link"
import { ArrowLeft, Mic, Phone } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export const metadata = {
  title: "Phone integration · VoiceFlow",
  description:
    "How VoiceFlow's channel-agnostic architecture extends to phone calls via Twilio Media Streams.",
}

export default function PhoneIntegrationDocs() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-3xl px-6 py-12">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3" /> Back to dashboard
        </Link>

        <header className="mt-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Docs</p>
            <h1 className="mt-1 font-heading text-4xl tracking-tight">
              Phone integration
            </h1>
            <p className="mt-2 max-w-xl text-muted-foreground">
              VoiceFlow's voice pipeline is channel-agnostic. The browser
              channel ships first; a Twilio phone adapter slots in next.
            </p>
          </div>
          <Badge variant="outline">Roadmap</Badge>
        </header>

        <section className="mt-10 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-xl">
                The channel-agnostic seam
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                Every conversation enters the AI pipeline through a{" "}
                <code className="font-mono">VoiceChannel</code> interface — a
                duplex audio stream plus a few lifecycle hooks. The pipeline
                itself (Deepgram for STT, Claude for reasoning, ElevenLabs for
                TTS) doesn't know or care which channel produced the audio.
              </p>
              <p>
                Today, <strong>BrowserChannel</strong> implements that
                interface over a browser WebSocket. The agent's public URL
                (<code className="font-mono">/talk/[slug]</code>) opens a
                socket to the voice service, streams the user's mic upstream,
                and plays the TTS audio back downstream.
              </p>
              <p>
                Tomorrow, <strong>TwilioChannel</strong> will implement the
                same interface over a{" "}
                <a
                  href="https://www.twilio.com/docs/voice/media-streams"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-foreground"
                >
                  Twilio Media Stream
                </a>
                . Same pipeline, different transport.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-xl">
                What a user will do
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3 text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">1. Connect Twilio.</strong>{" "}
                  Paste account SID, auth token, and the phone number you'd
                  like to use.
                </li>
                <li>
                  <strong className="text-foreground">
                    2. Point that number's voice webhook
                  </strong>{" "}
                  at <code className="font-mono">/api/twilio/incoming</code>{" "}
                  (one-click setup will do this automatically).
                </li>
                <li>
                  <strong className="text-foreground">
                    3. Toggle the phone channel on your agent.
                  </strong>{" "}
                  Same agent config (greeting, prompt, voice, FAQ) — now
                  reachable by phone too.
                </li>
                <li>
                  <strong className="text-foreground">4. Inbound calls</strong>{" "}
                  hit Twilio, Twilio opens a Media Stream to our voice
                  service, the TwilioChannel adapter hands audio to the same
                  pipeline. Captures, calls, and transcripts land in your
                  dashboard exactly like browser calls.
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-xl">
                Why we're shipping browser first
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                Browser voice is the highest-value, lowest-friction launch
                surface — no Twilio account, no number purchase, no telecom
                compliance. You drop a link on your site and it works.
              </p>
              <p>
                With the channel seam in place from day one, adding phone is
                additive: a new adapter, not a rewrite. Your existing agents
                will gain phone with a single toggle.
              </p>
            </CardContent>
          </Card>
        </section>

        <section className="mt-10 grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-base">
                <span className="inline-flex items-center gap-2">
                  <Mic className="size-4" /> Browser channel
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Badge>Available now</Badge>
              <p className="mt-2 text-xs text-muted-foreground">
                Every agent gets a public URL. Embeddable via iframe.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-base">
                <span className="inline-flex items-center gap-2">
                  <Phone className="size-4" /> Phone channel
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Badge variant="outline">Coming soon</Badge>
              <p className="mt-2 text-xs text-muted-foreground">
                Twilio Media Streams. SIP. Same agent config.
              </p>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  )
}

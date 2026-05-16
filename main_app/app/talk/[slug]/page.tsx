import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Mic } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, type AgentDoc } from "@/lib/db/models"
import { env } from "@/lib/env"
import { cn } from "@/lib/utils"
import { TalkRuntime } from "@/components/talk/talk-runtime"

type PageProps = {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ embed?: string }>
}

async function loadAgentBySlug(slug: string): Promise<AgentDoc | null> {
  const conn = await tryConnectMongoose()
  if (!conn) return null
  try {
    return await Agent.findOne({
      "channels.browser.publicSlug": slug,
      "channels.browser.enabled": true,
      status: "active",
    })
      .lean<AgentDoc>()
      .exec()
  } catch (err) {
    console.warn("[talk] agent lookup failed:", (err as Error).message)
    return null
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params
  const agent = await loadAgentBySlug(slug)
  if (!agent) return { title: "Agent unavailable · VoiceFlow" }
  return {
    title: `${agent.businessName} · AI Assistant`,
    description: agent.greeting,
    openGraph: {
      title: `${agent.businessName} · AI Assistant`,
      description: agent.greeting,
    },
  }
}

export default async function TalkPage({ params, searchParams }: PageProps) {
  const { slug } = await params
  const { embed } = (await searchParams) ?? {}
  const isEmbed = embed === "1" || embed === "true"

  const agent = await loadAgentBySlug(slug)
  if (!agent) notFound()

  const voiceServiceUrl = env.NEXT_PUBLIC_VOICE_SERVICE_WS_URL

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {!isEmbed ? (
        <header className="border-b border-border/40">
          <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <div className="flex size-6 items-center justify-center rounded-md bg-linear-to-br from-foreground to-foreground/60 text-background">
                <Mic className="size-3" />
              </div>
              <span className="text-sm text-muted-foreground">
                Powered by VoiceFlow
              </span>
            </div>
            <Badge variant="outline">Live</Badge>
          </div>
        </header>
      ) : null}

      <main
        className={cn(
          "mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6",
          isEmbed ? "py-6" : "py-12",
        )}
      >
        {voiceServiceUrl ? (
          <TalkRuntime
            agent={{
              slug,
              name: agent.name,
              businessName: agent.businessName,
              greeting: agent.greeting,
            }}
            voiceServiceUrl={voiceServiceUrl}
            embed={isEmbed}
          />
        ) : (
          <VoiceServiceNotConfigured
            embed={isEmbed}
            agent={{
              name: agent.name,
              businessName: agent.businessName,
              greeting: agent.greeting,
            }}
          />
        )}

        {!isEmbed && agent.faq && agent.faq.length > 0 ? (
          <section className="mt-12 w-full text-left">
            <h2 className="font-heading text-2xl">Frequently asked</h2>
            <div className="mt-4 divide-y divide-border/60">
              {agent.faq.map((item, idx) => (
                <div key={idx} className="py-4">
                  <p className="text-sm font-medium">{item.question}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {!isEmbed ? (
        <footer className="border-t border-border/40">
          <div className="mx-auto flex h-12 w-full max-w-3xl items-center justify-center px-6">
            <a
              href="/"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Build your own with VoiceFlow →
            </a>
          </div>
        </footer>
      ) : null}
    </div>
  )
}

function VoiceServiceNotConfigured({
  embed,
  agent,
}: {
  embed: boolean
  agent: { name: string; businessName: string; greeting: string }
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-sm tracking-widest text-muted-foreground uppercase">
        {agent.businessName}
      </p>
      <h1
        className={cn(
          "mt-2 font-heading tracking-tight",
          embed ? "text-3xl" : "text-5xl sm:text-6xl",
        )}
      >
        {agent.name}
      </h1>
      <p className="mx-auto mt-4 max-w-md text-balance text-muted-foreground">
        {agent.greeting}
      </p>
      <div
        aria-disabled
        className={cn(
          "mt-10 flex items-center justify-center rounded-full bg-linear-to-br from-foreground to-foreground/70 text-background opacity-60",
          embed ? "size-24" : "size-32",
        )}
      >
        <Mic className={embed ? "size-8" : "size-10"} />
      </div>
      <p className="mt-4 max-w-md text-balance text-xs text-muted-foreground">
        Voice service isn't connected yet. Set{" "}
        <code className="font-mono">NEXT_PUBLIC_VOICE_SERVICE_WS_URL</code>{" "}
        to enable real-time voice.
      </p>
    </div>
  )
}

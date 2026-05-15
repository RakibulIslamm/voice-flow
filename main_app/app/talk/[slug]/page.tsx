import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Mic } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, type AgentDoc } from "@/lib/db/models"
import { cn } from "@/lib/utils"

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
  if (!agent) {
    return { title: "Agent unavailable · VoiceFlow" }
  }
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

  return (
    <div
      className={cn(
        "flex flex-col bg-background",
        isEmbed ? "min-h-screen" : "min-h-screen",
      )}
    >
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
          "mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 text-center",
          isEmbed ? "py-8" : "py-16",
        )}
      >
        <p className="text-sm tracking-widest text-muted-foreground uppercase">
          {agent.businessName}
        </p>
        <h1
          className={cn(
            "mt-2 font-heading tracking-tight",
            isEmbed ? "text-3xl" : "text-5xl sm:text-6xl",
          )}
        >
          {agent.name}
        </h1>
        <p
          className={cn(
            "mx-auto mt-4 max-w-md text-balance text-muted-foreground",
            isEmbed ? "text-sm" : "text-base",
          )}
        >
          {agent.greeting}
        </p>

        <div className="mt-10 flex flex-col items-center gap-4">
          <button
            type="button"
            disabled
            aria-label="Tap to talk — voice UI ships in Phase 3"
            className={cn(
              "group relative flex items-center justify-center rounded-full bg-linear-to-br from-foreground to-foreground/70 text-background shadow-2xl shadow-foreground/20 transition-transform disabled:opacity-90",
              isEmbed ? "size-24" : "size-32",
            )}
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-foreground/20" />
            <Mic className={isEmbed ? "size-8" : "size-10"} />
          </button>
          <p className="text-xs text-muted-foreground">
            Tap to talk. Voice UI ships in Phase 3.
          </p>
          <p className="max-w-xs text-balance text-xs text-muted-foreground">
            Make sure your microphone is enabled. Click the button to start the
            conversation.
          </p>
        </div>

        {!isEmbed && agent.faq && agent.faq.length > 0 ? (
          <section className="mt-16 w-full text-left">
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

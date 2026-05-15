import { notFound } from "next/navigation"
import { Mic } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, type AgentDoc } from "@/lib/db/models"

type PageProps = {
  params: Promise<{ slug: string }>
}

async function loadAgent(slug: string): Promise<AgentDoc | null> {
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

export default async function TalkPage({ params }: PageProps) {
  const { slug } = await params
  const agent = await loadAgent(slug)

  if (!agent) notFound()

  return (
    <div className="flex min-h-screen flex-col bg-background">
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

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-sm text-muted-foreground">{agent.businessName}</p>
        <h1 className="mt-2 font-heading text-5xl tracking-tight sm:text-6xl">
          {agent.name}
        </h1>
        <p className="mx-auto mt-6 max-w-md text-balance text-muted-foreground">
          {agent.greeting}
        </p>

        <div className="mt-12 flex flex-col items-center gap-4">
          <button
            type="button"
            disabled
            aria-label="Talk button — voice UI ships in Phase 3"
            className="group relative flex size-32 items-center justify-center rounded-full bg-linear-to-br from-foreground to-foreground/70 text-background shadow-2xl shadow-foreground/20 transition-transform disabled:opacity-90"
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-foreground/20" />
            <Mic className="size-10" />
          </button>
          <p className="text-xs text-muted-foreground">
            Voice UI ships in Phase 3 — this page is the public landing.
          </p>
        </div>

        {agent.faq && agent.faq.length > 0 ? (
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
    </div>
  )
}

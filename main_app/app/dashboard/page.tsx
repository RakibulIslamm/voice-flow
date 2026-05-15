import Link from "next/link"
import { ArrowRight, ExternalLink, Mic, PhoneCall, Plus, Users } from "lucide-react"

import { safeAuth } from "@/auth"
import { features, missingFor } from "@/lib/env"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CopyButton } from "@/components/copy-button"
import { SetupNotice } from "@/components/setup-notice"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, Call, type AgentDoc, type CallDoc } from "@/lib/db/models"
import { getTemplate } from "@/lib/agents/templates"
import { publicTalkUrl } from "@/lib/urls"
import { redirect } from "next/navigation"

type AgentLean = AgentDoc & { _id: unknown }
type CallLean = CallDoc & { _id: unknown }

type DashboardData =
  | {
      ok: true
      agents: AgentLean[]
      callsThisMonth: Record<string, number>
      recentCalls: CallLean[]
    }
  | { ok: false; reason: "no-db" | "query-failed" }

async function loadData(userId: string): Promise<DashboardData> {
  const conn = await tryConnectMongoose()
  if (!conn) return { ok: false, reason: "no-db" }

  try {
    const monthAgo = new Date()
    monthAgo.setDate(monthAgo.getDate() - 30)

    const [agents, recentCalls, monthlyAggregate] = await Promise.all([
      Agent.find({ userId }).sort({ createdAt: -1 }).lean<AgentLean[]>().exec(),
      Call.find({ userId })
        .sort({ startedAt: -1 })
        .limit(10)
        .lean<CallLean[]>()
        .exec(),
      Call.aggregate<{ _id: unknown; count: number }>([
        { $match: { userId, startedAt: { $gte: monthAgo } } },
        { $group: { _id: "$agentId", count: { $sum: 1 } } },
      ]).exec(),
    ])

    const callsThisMonth: Record<string, number> = {}
    for (const row of monthlyAggregate) callsThisMonth[String(row._id)] = row.count

    return { ok: true, agents, recentCalls, callsThisMonth }
  } catch (err) {
    console.warn("[dashboard] DB query failed:", (err as Error).message)
    return { ok: false, reason: "query-failed" }
  }
}

export default async function DashboardPage() {
  const session = await safeAuth()
  if (!session?.user?.id) {
    redirect("/sign-in?callbackUrl=/dashboard")
  }

  const data = await loadData(session.user.id)

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Welcome back
            {session?.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""}.
          </p>
          <h1 className="font-heading text-4xl tracking-tight">Overview</h1>
        </div>
        <Link href="/dashboard/agents/new">
          <Button>
            <Plus /> Create agent
          </Button>
        </Link>
      </div>

      {!data.ok ? (
        <SetupNotice
          title={
            data.reason === "no-db"
              ? "Database isn't connected yet."
              : "Couldn't reach the database."
          }
          body={
            data.reason === "no-db"
              ? "Set MONGODB_URI in your environment to start storing agents, calls, and captures."
              : "The database is configured but the connection failed. Check your MongoDB cluster status and network access list."
          }
          missing={data.reason === "no-db" ? missingFor("database") : undefined}
        />
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Agents"
          value={data.ok ? data.agents.length : "—"}
          icon={Mic}
        />
        <Stat
          label="Calls (recent)"
          value={data.ok ? data.recentCalls.length : "—"}
          icon={PhoneCall}
        />
        <Stat
          label="Plan"
          value={(session?.user?.plan ?? "free").toUpperCase()}
          icon={Users}
        />
      </section>

      <section>
        <SectionHeader title="Your agents" actionHref="/dashboard/agents/new" />
        {!data.ok ? (
          <EmptyState
            title="Agents will appear here"
            body="Connect a database to create and manage your voice agents."
          />
        ) : data.agents.length === 0 ? (
          <EmptyState
            title="No agents yet"
            body="Create your first voice agent — pick a template and you'll have a working public URL in under a minute."
            cta={
              <Link href="/dashboard/agents/new">
                <Button>
                  Create agent <ArrowRight />
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.agents.map((agent) => (
              <AgentCard
                key={String(agent._id)}
                agent={agent}
                conversationsThisMonth={
                  data.callsThisMonth[String(agent._id)] ?? 0
                }
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeader title="Recent calls" actionHref="/dashboard/calls" />
        {!data.ok || data.recentCalls.length === 0 ? (
          <EmptyState
            title="No calls yet"
            body="Once your agent goes live, conversations and outcomes show up here in real time."
          />
        ) : (
          <Card className="p-0">
            <div className="divide-y divide-border/60">
              {data.recentCalls.slice(0, 5).map((c) => (
                <div
                  key={String(c._id)}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {c.outcome ?? "in progress"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.channel} ·{" "}
                      {c.startedAt
                        ? new Date(c.startedAt).toLocaleString()
                        : "—"}
                    </p>
                  </div>
                  <Badge variant="outline">{c.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        )}
      </section>
    </div>
  )
}

function AgentCard({
  agent,
  conversationsThisMonth,
}: {
  agent: AgentLean
  conversationsThisMonth: number
}) {
  const template = getTemplate(agent.template)
  const slug = agent.channels?.browser?.publicSlug
  const url = slug ? publicTalkUrl(slug) : null

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="font-heading text-lg leading-tight">
              {agent.name}
            </CardTitle>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {agent.businessName}
            </p>
          </div>
          <Badge
            variant={agent.status === "active" ? "default" : "secondary"}
            className="shrink-0"
          >
            {agent.status}
          </Badge>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="text-[10px]">
            {template.name}
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            {conversationsThisMonth} calls / 30d
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="mt-auto space-y-3">
        {url ? (
          <div className="flex items-center gap-1.5">
            <p className="flex-1 truncate font-mono text-[11px] text-muted-foreground">
              {url.replace(/^https?:\/\//, "")}
            </p>
            <CopyButton
              value={url}
              size="icon-sm"
              variant="ghost"
              label="Copy URL"
              successMessage="Public URL copied."
            />
          </div>
        ) : null}
        <div className="flex gap-2">
          {url ? (
            <a href={url} target="_blank" rel="noreferrer" className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                <ExternalLink /> Test agent
              </Button>
            </a>
          ) : null}
          <Link
            href={`/dashboard/agents/${String(agent._id)}?tab=calls`}
            className="flex-1"
          >
            <Button variant="ghost" size="sm" className="w-full">
              View calls
            </Button>
          </Link>
        </div>
        <Link
          href={`/dashboard/agents/${String(agent._id)}`}
          className="block text-center text-xs text-muted-foreground hover:text-foreground"
        >
          Manage agent →
        </Link>
      </CardContent>
    </Card>
  )
}

function Stat({
  label,
  value,
  icon: Icon,
}: {
  label: string
  value: string | number
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between py-4">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="font-heading text-3xl tracking-tight">{value}</p>
        </div>
        <div className="flex size-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
          <Icon className="size-4" />
        </div>
      </CardContent>
    </Card>
  )
}

function SectionHeader({
  title,
  actionHref,
}: {
  title: string
  actionHref?: string
}) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="font-heading text-2xl tracking-tight">{title}</h2>
      {actionHref ? (
        <Link
          href={actionHref}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          View all <ArrowRight className="size-3" />
        </Link>
      ) : null}
    </div>
  )
}

function EmptyState({
  title,
  body,
  cta,
}: {
  title: string
  body: string
  cta?: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="py-10 text-center">
        <p className="font-heading text-lg">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
          {body}
        </p>
        {cta ? <div className="mt-5 flex justify-center">{cta}</div> : null}
      </CardContent>
    </Card>
  )
}

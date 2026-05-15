import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight, Mic, PhoneCall, Users, Plus } from "lucide-react"

import { safeAuth } from "@/auth"
import { features, missingFor } from "@/lib/env"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SetupNotice } from "@/components/setup-notice"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, Call, type AgentDoc, type CallDoc } from "@/lib/db/models"

type AgentLean = AgentDoc & { _id: unknown }
type CallLean = CallDoc & { _id: unknown }

async function loadDashboardData(
  userId: string,
): Promise<
  | { ok: true; agents: AgentLean[]; recentCalls: CallLean[] }
  | { ok: false; reason: "no-db" | "query-failed" }
> {
  const conn = await tryConnectMongoose()
  if (!conn) return { ok: false, reason: "no-db" }

  try {
    const [agents, recentCalls] = await Promise.all([
      Agent.find({ userId }).sort({ createdAt: -1 }).lean<AgentLean[]>().exec(),
      Call.find({ userId })
        .sort({ startedAt: -1 })
        .limit(10)
        .lean<CallLean[]>()
        .exec(),
    ])
    return { ok: true, agents, recentCalls }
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

  const data = await loadDashboardData(session.user.id)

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
            <Plus /> New agent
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
        <SectionHeader title="Your agents" actionHref="/dashboard/agents" />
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
            {data.agents.map((a) => {
              const slug = a.channels?.browser?.publicSlug
              return (
                <Card key={String(a._id)}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="font-heading text-lg">
                        {a.name}
                      </CardTitle>
                      <Badge
                        variant={a.status === "active" ? "default" : "secondary"}
                      >
                        {a.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {a.template} · {a.businessName}
                    </p>
                  </CardHeader>
                  <CardContent>
                    {slug ? (
                      <Link
                        href={`/talk/${slug}`}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        /talk/{slug}
                      </Link>
                    ) : null}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <section>
        <SectionHeader title="Recent calls" actionHref="/dashboard/calls" />
        {!data.ok ? (
          <EmptyState
            title="Calls will appear here"
            body="Connect a database to record conversations and outcomes."
          />
        ) : data.recentCalls.length === 0 ? (
          <EmptyState
            title="No calls yet"
            body="Once your agent goes live, conversations and outcomes will show up here in real time."
          />
        ) : (
          <Card className="p-0">
            <div className="divide-y divide-border/60">
              {data.recentCalls.map((c) => (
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

      {!features.stripe ? (
        <SetupNotice
          title="Stripe isn't configured."
          body="Billing actions (upgrade, manage subscription) will be hidden until Stripe credentials are added in Phase 2."
          missing={missingFor("stripe")}
        />
      ) : null}
    </div>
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

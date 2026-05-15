import Link from "next/link"
import { ArrowRight, Mic, PhoneCall, Users, Plus } from "lucide-react"

import { auth } from "@/auth"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { connectMongoose } from "@/lib/db/connect"
import { Agent, Call } from "@/lib/db/models"

export default async function DashboardPage() {
  const session = await auth()
  const userId = session!.user.id

  await connectMongoose()

  const [agents, recentCalls] = await Promise.all([
    Agent.find({ userId }).sort({ createdAt: -1 }).lean().exec(),
    Call.find({ userId }).sort({ startedAt: -1 }).limit(10).lean().exec(),
  ])

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Welcome back{session?.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""}.
          </p>
          <h1 className="font-heading text-4xl tracking-tight">Overview</h1>
        </div>
        <Link href="/dashboard/agents/new">
          <Button>
            <Plus /> New agent
          </Button>
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="Agents" value={agents.length} icon={Mic} />
        <Stat
          label="Calls (recent)"
          value={recentCalls.length}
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
        {agents.length === 0 ? (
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
            {agents.map((a) => {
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
        {recentCalls.length === 0 ? (
          <EmptyState
            title="No calls yet"
            body="Once your agent goes live, conversations and outcomes will show up here in real time."
          />
        ) : (
          <Card className="p-0">
            <div className="divide-y divide-border/60">
              {recentCalls.map((c) => (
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

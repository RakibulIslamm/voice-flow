import Link from "next/link"
import { notFound } from "next/navigation"
import {
  ArrowLeft,
  ExternalLink,
  Mic,
  Phone,
  Sparkles,
} from "lucide-react"
import { formatDistanceToNow } from "date-fns"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { SetupNotice } from "@/components/setup-notice"
import { AgentSettingsForm } from "@/components/agents/agent-settings-form"
import { BrowserChannelToggle } from "@/components/agents/channel-toggles"
import { CallsChart } from "@/components/agents/calls-chart"
import { DeleteAgentButton } from "@/components/agents/delete-agent-button"
import {
  loadAgentCalls,
  loadAgentCaptures,
  loadAgentForUser,
  loadAgentStats,
} from "@/lib/agents/queries"
import {
  defaultBusinessHours,
  getTemplate,
  type TemplateId,
} from "@/lib/agents/templates"
import { fetchAvailableVoices } from "@/lib/agents/voices"
import { embedSnippet, publicTalkUrl } from "@/lib/urls"
import { requireUserId } from "@/lib/auth-guard"

export const dynamic = "force-dynamic"

type PageProps = {
  params: Promise<{ agentId: string }>
  searchParams?: Promise<{ tab?: string }>
}

export default async function AgentDetailPage({
  params,
  searchParams,
}: PageProps) {
  const userId = await requireUserId("/dashboard")
  const { agentId } = await params
  const { tab } = (await searchParams) ?? {}

  const agent = await loadAgentForUser(agentId, userId)
  if (!agent) notFound()

  const [calls, captures, stats, voicePack] = await Promise.all([
    loadAgentCalls(agentId, { limit: 50 }),
    loadAgentCaptures(agentId, 50),
    loadAgentStats(agentId),
    fetchAvailableVoices(),
  ])

  const template = getTemplate(agent.template)
  const slug = agent.channels?.browser?.publicSlug
  const browserEnabled = !!agent.channels?.browser?.enabled
  const url = slug ? publicTalkUrl(slug) : null

  const defaultTab = tab && [
    "overview",
    "test",
    "embed",
    "calls",
    "captures",
    "channels",
    "settings",
    "analytics",
  ].includes(tab)
    ? tab
    : "overview"

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3" /> Back to dashboard
          </Link>
          <h1 className="mt-2 font-heading text-4xl tracking-tight">
            {agent.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {template.name} · {agent.businessName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={agent.status === "active" ? "default" : "secondary"}>
            {agent.status}
          </Badge>
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm">
                <ExternalLink /> Open public URL
              </Button>
            </a>
          ) : null}
        </div>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList className="flex h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="test">Test</TabsTrigger>
          <TabsTrigger value="embed">Embed</TabsTrigger>
          <TabsTrigger value="calls">Calls</TabsTrigger>
          <TabsTrigger value="captures">Captures</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="channels">Channels</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6 pt-6">
          <section className="grid gap-4 sm:grid-cols-3">
            <Stat label="Calls this month" value={stats.callsThisMonth} />
            <Stat
              label="Avg duration"
              value={
                stats.avgDurationSeconds === null
                  ? "—"
                  : `${Math.floor(stats.avgDurationSeconds / 60)}m ${stats.avgDurationSeconds % 60}s`
              }
            />
            <Stat
              label="Capture rate"
              value={
                stats.captureRate === null
                  ? "—"
                  : `${Math.round(stats.captureRate * 100)}%`
              }
            />
          </section>
          <div>
            <h2 className="mb-3 font-heading text-2xl tracking-tight">
              Recent calls
            </h2>
            <RecentCallsTable calls={calls.slice(0, 5)} />
          </div>
        </TabsContent>

        <TabsContent value="test" className="space-y-4 pt-6">
          <Card>
            <CardContent className="space-y-4 py-10 text-center">
              <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Mic className="size-7" />
              </div>
              <div>
                <h2 className="font-heading text-2xl tracking-tight">
                  In-dashboard voice tester
                </h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                  Live mic-to-mic preview lands in Phase 3 alongside the public
                  talk page. The same voice pipeline will power both.
                </p>
              </div>
              {url ? (
                <a href={url} target="_blank" rel="noreferrer">
                  <Button variant="outline">
                    <ExternalLink /> Open public URL in the meantime
                  </Button>
                </a>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="embed" className="space-y-6 pt-6">
          {slug ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-lg">
                    Public URL
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input value={url ?? ""} readOnly className="font-mono text-xs" />
                    <CopyButton
                      value={url ?? ""}
                      label="Copy URL"
                      successMessage="Public URL copied."
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Share this link anywhere. No login required for visitors.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="font-heading text-lg">
                    Iframe embed
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    readOnly
                    value={embedSnippet(slug)}
                    rows={3}
                    className="font-mono text-xs leading-relaxed"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton
                      value={embedSnippet(slug)}
                      label="Copy embed"
                      successMessage="Embed snippet copied."
                    />
                    <CopyButton
                      value={url ?? ""}
                      label="Share with team"
                      variant="ghost"
                      successMessage="Public URL copied."
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    The <code className="font-mono">?embed=1</code> mode strips
                    the header &amp; footer so it slots cleanly into your site.
                  </p>
                </CardContent>
              </Card>
            </>
          ) : (
            <SetupNotice
              title="No public URL assigned yet."
              body="Re-save this agent in Settings to generate one."
            />
          )}
        </TabsContent>

        <TabsContent value="calls" className="space-y-4 pt-6">
          <CallsList calls={calls} />
        </TabsContent>

        <TabsContent value="captures" className="space-y-4 pt-6">
          <CapturesList captures={captures} />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6 pt-6">
          <AgentSettingsForm
            agentId={agentId}
            voices={voicePack.voices}
            voiceSource={voicePack.source}
            initial={{
              name: agent.name,
              businessName: agent.businessName,
              template: agent.template as TemplateId,
              greeting: agent.greeting,
              systemPrompt: agent.systemPrompt,
              voiceId: agent.voiceId,
              businessHours:
                (agent.businessHours as ReturnType<typeof defaultBusinessHours>) ??
                defaultBusinessHours(),
              faq: agent.faq ?? [],
              status: agent.status as "active" | "paused",
            }}
          />
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg text-destructive">
                Danger zone
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Delete this agent permanently. Call history is retained.
              </p>
              <DeleteAgentButton agentId={agentId} agentName={agent.name} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="channels" className="space-y-4 pt-6">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="font-heading text-lg">
                    Browser voice
                  </CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Visitors can talk to this agent at{" "}
                    <code className="font-mono">{url ?? "—"}</code>.
                  </p>
                </div>
                <BrowserChannelToggle
                  agentId={agentId}
                  initialEnabled={browserEnabled}
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Input
                  value={url ?? ""}
                  readOnly
                  className="font-mono text-xs"
                  placeholder="Public URL pending"
                />
                {url ? (
                  <CopyButton
                    value={url}
                    label="Copy"
                    successMessage="URL copied."
                  />
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="font-heading text-lg">
                    <span className="inline-flex items-center gap-2">
                      <Phone className="size-4 text-muted-foreground" />
                      Phone
                    </span>
                  </CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Phone integration is on the roadmap. Same agent, just a
                    different channel adapter.
                  </p>
                </div>
                <Badge variant="outline">Coming soon</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <Link href="/docs/phone-integration">
                <Button variant="outline" size="sm">
                  <Sparkles /> Learn about Twilio integration
                </Button>
              </Link>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6 pt-6">
          <section className="grid gap-4 sm:grid-cols-4">
            <Stat label="Calls (30d)" value={stats.callsThisMonth} />
            <Stat label="Total calls" value={stats.totalCalls} />
            <Stat
              label="Avg duration"
              value={
                stats.avgDurationSeconds === null
                  ? "—"
                  : `${Math.floor(stats.avgDurationSeconds / 60)}m ${stats.avgDurationSeconds % 60}s`
              }
            />
            <Stat
              label="Capture rate"
              value={
                stats.captureRate === null
                  ? "—"
                  : `${Math.round(stats.captureRate * 100)}%`
              }
            />
          </section>
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Calls per day · last 30 days
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CallsChart data={stats.callsByDay} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 font-heading text-3xl tracking-tight">{value}</p>
      </CardContent>
    </Card>
  )
}

function RecentCallsTable({
  calls,
}: {
  calls: Awaited<ReturnType<typeof loadAgentCalls>>
}) {
  if (calls.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No calls yet. Once your agent goes live, conversations show up here.
        </CardContent>
      </Card>
    )
  }
  return (
    <Card className="p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Started</TableHead>
            <TableHead>Channel</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Outcome</TableHead>
            <TableHead className="text-right">Duration</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {calls.map((c) => (
            <TableRow key={String(c._id)}>
              <TableCell className="text-xs text-muted-foreground">
                {c.startedAt
                  ? formatDistanceToNow(new Date(c.startedAt), {
                      addSuffix: true,
                    })
                  : "—"}
              </TableCell>
              <TableCell>
                <Badge variant="outline">{c.channel}</Badge>
              </TableCell>
              <TableCell>
                <CallStatusBadge status={c.status} />
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {c.outcome ?? "—"}
              </TableCell>
              <TableCell className="text-right text-xs text-muted-foreground">
                {c.durationSeconds ? `${c.durationSeconds}s` : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

function CallsList({
  calls,
}: {
  calls: Awaited<ReturnType<typeof loadAgentCalls>>
}) {
  if (calls.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No calls yet.
        </CardContent>
      </Card>
    )
  }
  return <RecentCallsTable calls={calls} />
}

function CapturesList({
  captures,
}: {
  captures: Awaited<ReturnType<typeof loadAgentCaptures>>
}) {
  if (captures.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No captures yet. Captures appear when your agent books an appointment,
          logs a lead, or saves caller info.
        </CardContent>
      </Card>
    )
  }
  return (
    <Card className="p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Data preview</TableHead>
            <TableHead className="text-right">Source call</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {captures.map((c) => (
            <TableRow key={String(c._id)}>
              <TableCell className="text-xs text-muted-foreground">
                {c.createdAt
                  ? formatDistanceToNow(new Date(c.createdAt), {
                      addSuffix: true,
                    })
                  : "—"}
              </TableCell>
              <TableCell>
                <Badge variant="outline">{c.type}</Badge>
              </TableCell>
              <TableCell className="max-w-[420px] truncate text-xs text-muted-foreground">
                {previewCapture(c.data)}
              </TableCell>
              <TableCell className="text-right text-xs">
                <Link
                  href={`/dashboard/calls?callId=${String(c.callId)}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  View call →
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

function CallStatusBadge({ status }: { status?: string }) {
  switch (status) {
    case "in-progress":
      return <Badge>live</Badge>
    case "completed":
      return <Badge variant="outline">completed</Badge>
    case "abandoned":
      return <Badge variant="secondary">abandoned</Badge>
    case "failed":
      return <Badge variant="destructive">failed</Badge>
    default:
      return <Badge variant="outline">{status ?? "—"}</Badge>
  }
}

function previewCapture(data: unknown): string {
  if (!data || typeof data !== "object") return "—"
  const entries = Object.entries(data as Record<string, unknown>)
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(" · ")
}

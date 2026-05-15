import Link from "next/link"
import { formatDistanceToNow } from "date-fns"

import { requireUserId } from "@/lib/auth-guard"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { tryConnectMongoose } from "@/lib/db/connect"
import { Agent, Call, type AgentDoc, type CallDoc } from "@/lib/db/models"

export const dynamic = "force-dynamic"

type FilterStatus = "all" | "in-progress" | "completed" | "abandoned" | "failed"

type PageProps = {
  searchParams: Promise<{ status?: string; agentId?: string }>
}

export default async function CallsPage({ searchParams }: PageProps) {
  const userId = await requireUserId("/dashboard/calls")
  const { status, agentId } = await searchParams
  const filter: FilterStatus = isFilterStatus(status) ? status : "all"

  const conn = await tryConnectMongoose()
  if (!conn) {
    return (
      <div className="space-y-4">
        <Heading filter={filter} />
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Database isn't connected. Add MONGODB_URI to start recording calls.
          </CardContent>
        </Card>
      </div>
    )
  }

  const callQuery: Record<string, unknown> = { userId }
  if (filter !== "all") callQuery.status = filter
  if (agentId) callQuery.agentId = agentId

  const [calls, agents] = await Promise.all([
    Call.find(callQuery)
      .sort({ startedAt: -1 })
      .limit(200)
      .lean<(CallDoc & { _id: unknown })[]>()
      .exec(),
    Agent.find({ userId })
      .select({ name: 1, businessName: 1 })
      .lean<(AgentDoc & { _id: unknown })[]>()
      .exec(),
  ])

  const agentLookup = new Map<string, AgentDoc>(
    agents.map((a) => [String(a._id), a as AgentDoc]),
  )

  return (
    <div className="space-y-6">
      <Heading filter={filter} />

      <div className="flex flex-wrap gap-2 text-sm">
        {(["all", "in-progress", "completed", "abandoned", "failed"] as const).map(
          (f) => (
            <Link
              key={f}
              href={`/dashboard/calls${f === "all" ? "" : `?status=${f}`}`}
              className={
                filter === f
                  ? "rounded-md bg-foreground px-2.5 py-1 text-xs text-background"
                  : "rounded-md border border-border/60 px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              }
            >
              {f}
            </Link>
          ),
        )}
      </div>

      {calls.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No calls match this filter.
          </CardContent>
        </Card>
      ) : (
        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Started</TableHead>
                <TableHead>Agent</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead className="text-right">Duration</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {calls.map((c) => {
                const agent = agentLookup.get(String(c.agentId))
                return (
                  <TableRow key={String(c._id)}>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.startedAt
                        ? formatDistanceToNow(new Date(c.startedAt), {
                            addSuffix: true,
                          })
                        : "—"}
                    </TableCell>
                    <TableCell>
                      {agent ? (
                        <Link
                          href={`/dashboard/agents/${String(c.agentId)}?tab=calls`}
                          className="text-sm hover:underline"
                        >
                          {agent.name}
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          deleted agent
                        </span>
                      )}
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
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}

function Heading({ filter }: { filter: FilterStatus }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">
        {filter === "all" ? "All conversations" : `${filter} conversations`}
      </p>
      <h1 className="font-heading text-4xl tracking-tight">Calls</h1>
    </div>
  )
}

function isFilterStatus(s: string | undefined): s is FilterStatus {
  return s === "in-progress" || s === "completed" || s === "abandoned" || s === "failed"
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

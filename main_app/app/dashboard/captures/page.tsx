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
import { Agent, Capture, type AgentDoc, type CaptureDoc } from "@/lib/db/models"

export const dynamic = "force-dynamic"

export default async function CapturesPage() {
  const userId = await requireUserId("/dashboard/captures")

  const conn = await tryConnectMongoose()
  if (!conn) {
    return (
      <div className="space-y-4">
        <Heading />
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Database isn't connected. Captures will appear here once it is.
          </CardContent>
        </Card>
      </div>
    )
  }

  const [captures, agents] = await Promise.all([
    Capture.find({ userId })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean<(CaptureDoc & { _id: unknown })[]>()
      .exec(),
    Agent.find({ userId })
      .select({ name: 1 })
      .lean<(AgentDoc & { _id: unknown })[]>()
      .exec(),
  ])

  const agentLookup = new Map<string, AgentDoc>(
    agents.map((a) => [String(a._id), a as AgentDoc]),
  )

  return (
    <div className="space-y-6">
      <Heading />
      {captures.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No captures yet. Captures appear when your agent books an
            appointment, logs a lead, or saves caller info.
          </CardContent>
        </Card>
      ) : (
        <Card className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Agent</TableHead>
                <TableHead>Data preview</TableHead>
                <TableHead className="text-right">Source call</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {captures.map((c) => {
                const agent = agentLookup.get(String(c.agentId))
                return (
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
                    <TableCell>
                      {agent ? (
                        <Link
                          href={`/dashboard/agents/${String(c.agentId)}?tab=captures`}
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
                    <TableCell className="max-w-[420px] truncate text-xs text-muted-foreground">
                      {previewCapture(c.data)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/dashboard/calls?callId=${String(c.callId)}`}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        View call →
                      </Link>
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

function Heading() {
  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Leads, appointments, reservations, and callback requests.
      </p>
      <h1 className="font-heading text-4xl tracking-tight">Captures</h1>
    </div>
  )
}

function previewCapture(data: unknown): string {
  if (!data || typeof data !== "object") return "—"
  const entries = Object.entries(data as Record<string, unknown>)
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(" · ")
}

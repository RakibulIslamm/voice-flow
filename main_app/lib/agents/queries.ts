import "server-only"

import { isValidObjectId } from "mongoose"

import { tryConnectMongoose } from "@/lib/db/connect"
import {
  Agent,
  Call,
  Capture,
  type AgentDoc,
  type CallDoc,
  type CaptureDoc,
} from "@/lib/db/models"

export type AgentWithId = AgentDoc & { _id: unknown }
export type CallWithId = CallDoc & { _id: unknown }
export type CaptureWithId = CaptureDoc & { _id: unknown }

export async function loadAgentForUser(
  agentId: string,
  userId: string,
): Promise<AgentWithId | null> {
  if (!isValidObjectId(agentId)) return null
  const conn = await tryConnectMongoose()
  if (!conn) return null
  try {
    return await Agent.findOne({ _id: agentId, userId })
      .lean<AgentWithId>()
      .exec()
  } catch (err) {
    console.warn("[agents.load] failed:", (err as Error).message)
    return null
  }
}

export async function loadAgentCalls(
  agentId: string,
  options: { limit?: number; status?: CallDoc["status"] } = {},
): Promise<CallWithId[]> {
  const conn = await tryConnectMongoose()
  if (!conn) return []
  try {
    const query: Record<string, unknown> = { agentId }
    if (options.status) query.status = options.status
    return await Call.find(query)
      .sort({ startedAt: -1 })
      .limit(options.limit ?? 100)
      .lean<CallWithId[]>()
      .exec()
  } catch (err) {
    console.warn("[agents.calls] failed:", (err as Error).message)
    return []
  }
}

export async function loadAgentCaptures(
  agentId: string,
  limit = 100,
): Promise<CaptureWithId[]> {
  const conn = await tryConnectMongoose()
  if (!conn) return []
  try {
    return await Capture.find({ agentId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean<CaptureWithId[]>()
      .exec()
  } catch (err) {
    console.warn("[agents.captures] failed:", (err as Error).message)
    return []
  }
}

export type AgentStats = {
  callsThisMonth: number
  totalCalls: number
  avgDurationSeconds: number | null
  captureRate: number | null
  callsByDay: { date: string; calls: number }[]
}

export async function loadAgentStats(agentId: string): Promise<AgentStats> {
  const empty: AgentStats = {
    callsThisMonth: 0,
    totalCalls: 0,
    avgDurationSeconds: null,
    captureRate: null,
    callsByDay: buildEmptyByDay(30),
  }

  const conn = await tryConnectMongoose()
  if (!conn) return empty

  try {
    const now = new Date()
    const monthAgo = new Date(now)
    monthAgo.setDate(monthAgo.getDate() - 30)
    monthAgo.setHours(0, 0, 0, 0)

    const monthCalls = await Call.find({
      agentId,
      startedAt: { $gte: monthAgo },
    })
      .select({ startedAt: 1, durationSeconds: 1, status: 1 })
      .lean<{ startedAt?: Date; durationSeconds?: number; status?: string }[]>()
      .exec()

    const totalCalls = await Call.countDocuments({ agentId })
    const captureCount = await Capture.countDocuments({ agentId })

    const completed = monthCalls.filter(
      (c) => c.status === "completed" && typeof c.durationSeconds === "number",
    )
    const avgDurationSeconds = completed.length
      ? Math.round(
          completed.reduce((sum, c) => sum + (c.durationSeconds ?? 0), 0) /
            completed.length,
        )
      : null

    const captureRate = totalCalls > 0 ? captureCount / totalCalls : null

    return {
      callsThisMonth: monthCalls.length,
      totalCalls,
      avgDurationSeconds,
      captureRate,
      callsByDay: buildByDay(monthCalls.map((c) => c.startedAt), 30),
    }
  } catch (err) {
    console.warn("[agents.stats] failed:", (err as Error).message)
    return empty
  }
}

function buildEmptyByDay(days: number): { date: string; calls: number }[] {
  const out: { date: string; calls: number }[] = []
  const today = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    out.push({ date: dateKey(d), calls: 0 })
  }
  return out
}

function buildByDay(
  startedAts: (Date | undefined)[],
  days: number,
): { date: string; calls: number }[] {
  const buckets = new Map<string, number>()
  for (const d of buildEmptyByDay(days)) buckets.set(d.date, 0)
  for (const ts of startedAts) {
    if (!ts) continue
    const key = dateKey(new Date(ts))
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }
  return Array.from(buckets.entries()).map(([date, calls]) => ({ date, calls }))
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

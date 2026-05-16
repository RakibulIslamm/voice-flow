import { config } from "./config.js"
import type { AgentConfig } from "../types.js"

class NextApiClient {
  constructor(
    private baseUrl: string | undefined = config.NEXT_API_URL,
    private apiKey: string | undefined = config.VOICE_SERVICE_API_KEY,
  ) {}

  private headers(): Record<string, string> {
    const h: Record<string, string> = { "content-type": "application/json" }
    if (this.apiKey) h["x-api-key"] = this.apiKey
    return h
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    if (!this.baseUrl) {
      throw new Error(
        "NEXT_API_URL not set — voice service cannot reach the Next.js API.",
      )
    }
    const url = `${this.baseUrl.replace(/\/$/, "")}${path}`
    const res = await fetch(url, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => "")
      throw new Error(`POST ${path} → ${res.status}: ${detail}`)
    }
    return (await res.json()) as T
  }

  private async get<T>(path: string): Promise<T> {
    if (!this.baseUrl) {
      throw new Error("NEXT_API_URL not set")
    }
    const url = `${this.baseUrl.replace(/\/$/, "")}${path}`
    const res = await fetch(url, { headers: this.headers() })
    if (!res.ok) {
      const detail = await res.text().catch(() => "")
      throw new Error(`GET ${path} → ${res.status}: ${detail}`)
    }
    return (await res.json()) as T
  }

  fetchAgentBySlug(slug: string): Promise<AgentConfig> {
    return this.get<AgentConfig>(
      `/api/agents/by-slug/${encodeURIComponent(slug)}`,
    )
  }

  startCall(input: {
    agentId: string
    channel: "browser" | "phone"
    externalCallId: string
    callerInfo?: Record<string, unknown>
  }): Promise<{ callId: string; reused: boolean }> {
    return this.post("/api/calls/start", input)
  }

  pushTranscript(
    callId: string,
    turns: { role: "user" | "assistant"; content: string; timestamp?: Date }[],
  ): Promise<{ turns: number }> {
    return this.post("/api/transcripts/update", { callId, turns })
  }

  invokeTool(
    toolName: string,
    callId: string,
    input: Record<string, unknown>,
    output?: Record<string, unknown>,
  ): Promise<{ ok: boolean; captureId?: string }> {
    return this.post(
      `/api/tools/${encodeURIComponent(toolName)}`,
      { callId, input, output },
    )
  }

  endCall(input: {
    callId: string
    status?: "completed" | "failed" | "abandoned"
    outcome?: string
    summary?: string
    endedAt?: Date
  }): Promise<{ ok: boolean; durationSeconds?: number }> {
    return this.post("/api/calls/end", {
      ...input,
      endedAt: input.endedAt?.toISOString(),
    })
  }
}

export const nextApi = new NextApiClient()

export async function pushTranscript(
  callId: string,
  role: "user" | "assistant",
  content: string,
): Promise<void> {
  try {
    await nextApi.pushTranscript(callId, [{ role, content, timestamp: new Date() }])
  } catch (err) {
    console.warn(`[next-api] pushTranscript failed: ${(err as Error).message}`)
  }
}

export async function triggerCallSummary(callId: string, outcome?: string): Promise<void> {
  try {
    await nextApi.endCall({ callId, status: "completed", outcome })
  } catch (err) {
    console.warn(`[next-api] endCall failed: ${(err as Error).message}`)
  }
}

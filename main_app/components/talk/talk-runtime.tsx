"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Mic, MicOff, PhoneOff } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { MseAudioPlayer } from "@/lib/audio-player"
import { cn } from "@/lib/utils"

type AgentDescriptor = {
  slug: string
  name: string
  businessName: string
  greeting: string
}

type Turn = {
  id: string
  role: "user" | "assistant"
  content: string
  partial?: boolean
}

type Status = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "ended" | "error"

type Props = {
  agent: AgentDescriptor
  voiceServiceUrl: string
  embed?: boolean
}

const TARGET_SAMPLE_RATE = 16_000

function statusLabel(status: Status): string {
  switch (status) {
    case "idle":
      return "Tap to talk"
    case "connecting":
      return "Connecting…"
    case "listening":
      return "Listening"
    case "thinking":
      return "Thinking"
    case "speaking":
      return "Speaking"
    case "ended":
      return "Call ended"
    case "error":
      return "Error"
  }
}

/** Convert a Float32Array of mono samples (range [-1, 1]) to little-endian Int16 PCM. */
function float32ToPcm16(input: Float32Array): ArrayBuffer {
  const out = new ArrayBuffer(input.length * 2)
  const view = new DataView(out)
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]))
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return out
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let binary = ""
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

export function TalkRuntime({ agent, voiceServiceUrl, embed }: Props) {
  const [status, setStatus] = useState<Status>("idle")
  const [error, setError] = useState<string | null>(null)
  const [turns, setTurns] = useState<Turn[]>([])
  const [muted, setMuted] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const workletNodeRef = useRef<AudioWorkletNode | null>(null)
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const playerRef = useRef<MseAudioPlayer | null>(null)
  const partialIdRef = useRef<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll the transcript as it grows.
  useEffect(() => {
    if (!scrollRef.current) return
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [turns])

  const wsUrl = useMemo(() => {
    const base = voiceServiceUrl.replace(/\/$/, "")
    return `${base}/browser?agentSlug=${encodeURIComponent(agent.slug)}`
  }, [voiceServiceUrl, agent.slug])

  function appendTurn(turn: Turn) {
    setTurns((prev) => [...prev, turn])
  }

  function upsertPartial(role: "user", content: string) {
    setTurns((prev) => {
      const id = partialIdRef.current
      if (id) {
        return prev.map((t) =>
          t.id === id ? { ...t, content, partial: true } : t,
        )
      }
      const newId = `partial-${Date.now()}`
      partialIdRef.current = newId
      return [...prev, { id: newId, role, content, partial: true }]
    })
  }

  function finalizePartial(role: "user", content: string) {
    setTurns((prev) => {
      const id = partialIdRef.current
      partialIdRef.current = null
      if (id) {
        return prev.map((t) =>
          t.id === id ? { ...t, content, partial: false } : t,
        )
      }
      return [...prev, { id: `u-${Date.now()}`, role, content }]
    })
  }

  async function startCall() {
    setError(null)
    setTurns([])
    setStatus("connecting")
    partialIdRef.current = null

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      setStatus("error")
      setError(
        "Microphone access denied. Allow microphone permission and try again.",
      )
      console.warn("[talk] mic denied:", err)
      return
    }
    streamRef.current = stream

    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    const player = new MseAudioPlayer()
    player.start()
    playerRef.current = player

    ws.onopen = async () => {
      try {
        // 16 kHz mono PCM is exactly what Deepgram wants — no container
        // parsing, no codec ambiguity, no chunked-WebM fragmentation issues.
        const AudioCtor: typeof AudioContext =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext
        const ctx = new AudioCtor({ sampleRate: TARGET_SAMPLE_RATE })
        audioContextRef.current = ctx

        await ctx.audioWorklet.addModule("/pcm-capture-worklet.js")

        const source = ctx.createMediaStreamSource(stream)
        sourceNodeRef.current = source

        const worklet = new AudioWorkletNode(ctx, "pcm-capture")
        workletNodeRef.current = worklet
        worklet.port.onmessage = (event) => {
          if (ws.readyState !== WebSocket.OPEN) return
          const float32 = event.data as Float32Array
          const pcm = float32ToPcm16(float32)
          const base64 = arrayBufferToBase64(pcm)
          try {
            ws.send(JSON.stringify({ type: "audio", data: base64 }))
          } catch (err) {
            console.warn("[talk] failed to send audio chunk:", err)
          }
        }

        source.connect(worklet)
        // The worklet sinks the audio — no need to connect it to destination
        // (we don't want to hear our own mic). But Chrome requires the graph
        // to reach destination for some scheduling, so route silently.
        const silent = ctx.createGain()
        silent.gain.value = 0
        worklet.connect(silent).connect(ctx.destination)

        setStatus("listening")
      } catch (err) {
        console.error("[talk] audio capture setup failed:", err)
        setError("Couldn't start audio capture. Try refreshing the page.")
        setStatus("error")
      }
    }

    ws.onmessage = (event) => {
      let msg: { type?: string; [k: string]: unknown }
      try {
        msg = JSON.parse(typeof event.data === "string" ? event.data : "{}")
      } catch {
        return
      }

      switch (msg.type) {
        case "audio": {
          const data = msg.data as string | undefined
          if (data) playerRef.current?.enqueue(base64ToArrayBuffer(data))
          break
        }
        case "status": {
          const state = msg.state as Status | undefined
          if (state) setStatus(state)
          break
        }
        case "transcript": {
          const role = msg.role as "user" | "assistant"
          const content = (msg.content as string) ?? ""
          const partial = !!msg.partial
          if (role === "user") {
            if (partial) upsertPartial("user", content)
            else finalizePartial("user", content)
          } else {
            appendTurn({
              id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              role: "assistant",
              content,
            })
          }
          break
        }
        case "error": {
          const message = (msg.message as string) ?? "Voice service error"
          setError(message)
          setStatus("error")
          break
        }
        case "call_id":
          // ignored — server-side bookkeeping only
          break
      }
    }

    ws.onerror = () => {
      setStatus("error")
      setError("Connection to voice service failed.")
    }

    ws.onclose = () => {
      cleanupCall(false)
      setStatus((s) => (s === "error" ? s : "ended"))
    }
  }

  function cleanupCall(closeWs: boolean) {
    try {
      workletNodeRef.current?.port.close()
      workletNodeRef.current?.disconnect()
    } catch {
      // ignored
    }
    workletNodeRef.current = null

    try {
      sourceNodeRef.current?.disconnect()
    } catch {
      // ignored
    }
    sourceNodeRef.current = null

    try {
      void audioContextRef.current?.close()
    } catch {
      // ignored
    }
    audioContextRef.current = null

    try {
      streamRef.current?.getTracks().forEach((t) => t.stop())
    } catch {
      // ignored
    }
    streamRef.current = null

    if (closeWs && wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: "stop" }))
      } catch {
        // ignored
      }
      try {
        wsRef.current.close()
      } catch {
        // ignored
      }
    }
    wsRef.current = null

    playerRef.current?.dispose()
    playerRef.current = null
  }

  function endCall() {
    cleanupCall(true)
    setStatus("ended")
  }

  function toggleMute() {
    const next = !muted
    setMuted(next)
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next))
  }

  // Cleanup on unmount.
  useEffect(() => {
    return () => cleanupCall(true)
  }, [])

  const inCall =
    status === "listening" || status === "thinking" || status === "speaking"

  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-2xl flex-col items-center gap-6",
        embed ? "py-2" : "py-4",
      )}
    >
      <div className="flex flex-col items-center gap-3">
        <p className="text-sm tracking-widest text-muted-foreground uppercase">
          {agent.businessName}
        </p>
        <h1
          className={cn(
            "font-heading tracking-tight",
            embed ? "text-3xl" : "text-5xl sm:text-6xl",
          )}
        >
          {agent.name}
        </h1>
      </div>

      <TalkButton
        status={status}
        inCall={inCall}
        muted={muted}
        embed={embed}
        onStart={startCall}
        onEnd={endCall}
        onToggleMute={toggleMute}
      />

      <div className="flex flex-col items-center gap-1">
        <Badge variant={status === "error" ? "destructive" : "outline"}>
          {statusLabel(status)}
        </Badge>
        {status === "idle" ? (
          <p className="max-w-xs text-balance text-center text-xs text-muted-foreground">
            {agent.greeting}
          </p>
        ) : null}
        {error ? (
          <p className="max-w-md text-balance text-center text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      {turns.length > 0 ? (
        <div className="w-full">
          <ScrollArea className={embed ? "h-48" : "h-72"}>
            <div ref={scrollRef} className="space-y-2 px-1">
              {turns.map((t) => (
                <TranscriptBubble key={t.id} turn={t} />
              ))}
            </div>
          </ScrollArea>
        </div>
      ) : status === "idle" ? (
        <p className="max-w-xs text-balance text-center text-xs text-muted-foreground">
          Make sure your microphone is enabled. Click the button to start.
        </p>
      ) : null}
    </div>
  )
}

function TalkButton({
  status,
  inCall,
  muted,
  embed,
  onStart,
  onEnd,
  onToggleMute,
}: {
  status: Status
  inCall: boolean
  muted: boolean
  embed?: boolean
  onStart: () => void
  onEnd: () => void
  onToggleMute: () => void
}) {
  const size = embed ? "size-24" : "size-32"

  if (status === "idle" || status === "ended" || status === "error") {
    return (
      <button
        type="button"
        onClick={onStart}
        aria-label="Tap to talk"
        className={cn(
          "group relative flex items-center justify-center rounded-full bg-linear-to-br from-foreground to-foreground/70 text-background shadow-2xl shadow-foreground/20 transition-transform hover:scale-[1.02] active:scale-95",
          size,
        )}
      >
        <Mic className={embed ? "size-8" : "size-10"} />
      </button>
    )
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={cn(
          "relative flex items-center justify-center rounded-full bg-linear-to-br from-foreground to-foreground/70 text-background shadow-2xl shadow-foreground/20",
          size,
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 rounded-full bg-foreground/15",
            status === "listening" && "animate-ping",
            status === "speaking" && "animate-pulse",
          )}
        />
        {status === "thinking" ? (
          <ThinkingDots />
        ) : (
          <Mic className={embed ? "size-8" : "size-10"} />
        )}
      </div>
      {inCall ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute microphone" : "Mute microphone"}
          >
            {muted ? <MicOff /> : <Mic />}
            {muted ? "Unmute" : "Mute"}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onEnd}
            aria-label="End call"
          >
            <PhoneOff /> End call
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function ThinkingDots() {
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      <Dot delay="0ms" />
      <Dot delay="150ms" />
      <Dot delay="300ms" />
    </div>
  )
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="block size-2 animate-bounce rounded-full bg-background"
      style={{ animationDelay: delay }}
    />
  )
}

function TranscriptBubble({ turn }: { turn: Turn }) {
  const isUser = turn.role === "user"
  return (
    <div
      className={cn(
        "flex",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-snug",
          isUser
            ? "bg-foreground text-background"
            : "bg-card text-card-foreground ring-1 ring-border/60",
          turn.partial && "opacity-60",
        )}
      >
        {turn.content || (turn.partial ? "…" : "")}
      </div>
    </div>
  )
}

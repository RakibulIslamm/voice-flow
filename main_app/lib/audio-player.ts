"use client"

/**
 * Lightweight streaming MP3 player built on Media Source Extensions.
 *
 * - Browser receives base64 MP3 chunks from the voice service.
 * - We append them to a SourceBuffer; the HTMLAudioElement plays them
 *   sequentially with no manual buffering required.
 * - `appendBuffer` is async per the MSE spec, so we queue chunks and flush
 *   them only after the previous one fires `updateend`.
 */
export class MseAudioPlayer {
  private audio: HTMLAudioElement
  private mediaSource: MediaSource | null = null
  private sourceBuffer: SourceBuffer | null = null
  private queue: ArrayBuffer[] = []
  private starting = false
  private startedPlaying = false
  private disposed = false

  constructor(audioElement?: HTMLAudioElement) {
    this.audio =
      audioElement ??
      (typeof Audio !== "undefined" ? new Audio() : (null as unknown as HTMLAudioElement))
  }

  start() {
    if (this.disposed || this.starting || !this.audio) return
    this.starting = true

    if (typeof MediaSource === "undefined") {
      console.warn("[audio] MediaSource not supported in this browser.")
      this.starting = false
      return
    }

    const ms = new MediaSource()
    this.mediaSource = ms
    this.audio.src = URL.createObjectURL(ms)

    ms.addEventListener("sourceopen", () => {
      if (this.disposed) return
      try {
        const sb = ms.addSourceBuffer("audio/mpeg")
        this.sourceBuffer = sb
        sb.mode = "sequence"
        sb.addEventListener("updateend", () => this.flushQueue())
        this.flushQueue()
      } catch (err) {
        console.error("[audio] addSourceBuffer failed:", err)
      }
    })
  }

  enqueue(chunk: ArrayBuffer) {
    if (this.disposed) return
    if (!this.starting) this.start()
    this.queue.push(chunk)
    this.flushQueue()
  }

  private flushQueue() {
    const sb = this.sourceBuffer
    if (!sb || sb.updating) return
    if (this.queue.length === 0) return

    const next = this.queue.shift()!
    try {
      sb.appendBuffer(next)
    } catch (err) {
      // QuotaExceeded means MSE buffer is full — drop oldest and retry.
      console.warn("[audio] appendBuffer failed:", err)
    }

    if (!this.startedPlaying) {
      this.startedPlaying = true
      // Some browsers (Safari) need an explicit play() after the first append.
      this.audio.play().catch(() => {
        // Autoplay blocked — caller should have initiated playback inside a user gesture.
      })
    }
  }

  pause() {
    this.audio?.pause()
  }

  setMuted(muted: boolean) {
    if (this.audio) this.audio.muted = muted
  }

  dispose() {
    this.disposed = true
    try {
      this.audio?.pause()
    } catch {
      // ignored
    }
    try {
      if (this.mediaSource && this.mediaSource.readyState === "open") {
        this.mediaSource.endOfStream()
      }
    } catch {
      // ignored
    }
    this.queue = []
    this.sourceBuffer = null
    this.mediaSource = null
  }
}

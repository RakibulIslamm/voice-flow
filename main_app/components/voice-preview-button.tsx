"use client"

import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"

import { Button } from "@/components/ui/button"

type Props = {
  previewUrl?: string
  voiceName: string
}

export function VoicePreviewButton({ previewUrl, voiceName }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const audio = audioRef.current
    return () => {
      audio?.pause()
    }
  }, [])

  if (!previewUrl) {
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled
        aria-label="Preview unavailable"
      >
        <Play /> Preview
      </Button>
    )
  }

  function toggle() {
    if (!audioRef.current) {
      audioRef.current = new Audio(previewUrl)
      audioRef.current.addEventListener("ended", () => setPlaying(false))
      audioRef.current.addEventListener("pause", () => setPlaying(false))
    }
    if (playing) {
      audioRef.current.pause()
      setPlaying(false)
    } else {
      audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch((err) => {
          console.warn(`[voice-preview] failed for ${voiceName}:`, err)
          setPlaying(false)
        })
    }
  }

  const Icon = playing ? Pause : Play
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={toggle}
      aria-label={`Preview ${voiceName}`}
    >
      <Icon /> {playing ? "Stop" : "Preview"}
    </Button>
  )
}

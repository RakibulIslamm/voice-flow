import "server-only"

import { env } from "@/lib/env"

export type Voice = {
  voiceId: string
  name: string
  description?: string
  labels?: Record<string, string>
  previewUrl?: string
  source: "live" | "default"
}

/**
 * Curated fallback list — ElevenLabs' well-known pre-made voices. Used when
 * ELEVENLABS_API_KEY isn't configured so the wizard still works for users
 * exploring the product before they wire up credentials.
 */
const FALLBACK_VOICES: Voice[] = [
  { voiceId: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", description: "Calm, narration-friendly American female", labels: { accent: "American", gender: "female" }, source: "default" },
  { voiceId: "AZnzlk1XvdvUeBnXmlld", name: "Domi", description: "Strong, confident American female", labels: { accent: "American", gender: "female" }, source: "default" },
  { voiceId: "EXAVITQu4vr4xnSDxMaL", name: "Bella", description: "Soft, warm American female", labels: { accent: "American", gender: "female" }, source: "default" },
  { voiceId: "MF3mGyEYCl7XYWbV9V6O", name: "Elli", description: "Emotional, young American female", labels: { accent: "American", gender: "female" }, source: "default" },
  { voiceId: "ErXwobaYiN019PkySvjV", name: "Antoni", description: "Well-rounded American male", labels: { accent: "American", gender: "male" }, source: "default" },
  { voiceId: "pNInz6obpgDQGcFmaJgB", name: "Adam", description: "Deep, narrative American male", labels: { accent: "American", gender: "male" }, source: "default" },
  { voiceId: "TxGEqnHWrfWFTfGW9XjX", name: "Josh", description: "Deep, mature American male", labels: { accent: "American", gender: "male" }, source: "default" },
  { voiceId: "VR6AewLTigWG4xSOukaG", name: "Arnold", description: "Crisp, authoritative American male", labels: { accent: "American", gender: "male" }, source: "default" },
  { voiceId: "yoZ06aMxZJJ28mfd3POQ", name: "Sam", description: "Raspy, casual American male", labels: { accent: "American", gender: "male" }, source: "default" },
]

type ElevenLabsVoicesResponse = {
  voices: Array<{
    voice_id: string
    name: string
    description?: string
    labels?: Record<string, string>
    preview_url?: string
  }>
}

export async function fetchAvailableVoices(): Promise<{
  voices: Voice[]
  source: "live" | "default"
}> {
  if (!env.ELEVENLABS_API_KEY) {
    return { voices: FALLBACK_VOICES, source: "default" }
  }

  try {
    const res = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: {
        "xi-api-key": env.ELEVENLABS_API_KEY,
        Accept: "application/json",
      },
      // Cache for an hour — voice lists rarely change.
      next: { revalidate: 3600 },
    })

    if (!res.ok) {
      console.warn(`[voices] ElevenLabs returned ${res.status}, using fallback`)
      return { voices: FALLBACK_VOICES, source: "default" }
    }

    const data = (await res.json()) as ElevenLabsVoicesResponse
    const voices: Voice[] = data.voices.map((v) => ({
      voiceId: v.voice_id,
      name: v.name,
      description: v.description,
      labels: v.labels,
      previewUrl: v.preview_url,
      source: "live",
    }))
    return { voices, source: "live" }
  } catch (err) {
    console.warn("[voices] ElevenLabs fetch failed:", (err as Error).message)
    return { voices: FALLBACK_VOICES, source: "default" }
  }
}

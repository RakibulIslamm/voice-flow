import { env } from "@/lib/env"

export function publicAppUrl(): string {
  return env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
}

export function publicTalkUrl(slug: string, options?: { embed?: boolean }): string {
  const base = publicAppUrl().replace(/\/$/, "")
  const path = `/talk/${slug}`
  return options?.embed ? `${base}${path}?embed=1` : `${base}${path}`
}

export function embedSnippet(slug: string): string {
  const url = publicTalkUrl(slug, { embed: true })
  return `<iframe src="${url}" width="400" height="600" allow="microphone" frameborder="0"></iframe>`
}

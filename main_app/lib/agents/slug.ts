import { randomBytes } from "node:crypto"

const STOPWORDS = new Set(["the", "and", "of", "a", "an", "for", "to", "in"])

export function slugifyBase(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .filter((token) => token && !STOPWORDS.has(token))
    .join("-")
    .slice(0, 40)
}

export function randomSlugSuffix(length = 4): string {
  return randomBytes(8).toString("hex").slice(0, length)
}

/**
 * Generates candidate slugs from a business name. The first candidate is the
 * plain slug; if that's taken we append a short random suffix and retry.
 * Reserve `agent` as a fallback when the input slugifies to nothing.
 */
export function generateSlugCandidates(businessName: string, attempts = 8): string[] {
  const base = slugifyBase(businessName) || "agent"
  const candidates = [base]
  for (let i = 0; i < attempts; i++) {
    candidates.push(`${base}-${randomSlugSuffix(4)}`)
  }
  return candidates
}

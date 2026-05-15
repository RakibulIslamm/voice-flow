import { z } from "zod"

const optional = <T extends z.ZodType<string>>(s?: T) => {
  const schema = (s ?? z.string().min(1)) as z.ZodType<string>
  return z.preprocess((v) => (v === "" ? undefined : v), schema.optional())
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: optional(z.url()),

  // Auth
  AUTH_SECRET: optional(),
  AUTH_GOOGLE_ID: optional(),
  AUTH_GOOGLE_SECRET: optional(),
  RESEND_API_KEY: optional(),
  RESEND_FROM_EMAIL: z
    .string()
    .default("VoiceFlow <onboarding@resend.dev>"),

  // Database
  MONGODB_URI: optional(),

  // LLM
  OPENROUTER_API_KEY: optional(),
  OPENROUTER_BASE_URL: optional(z.url()),

  // Voice
  DEEPGRAM_API_KEY: optional(),
  ELEVENLABS_API_KEY: optional(),
  ELEVENLABS_VOICE_ID: optional(),

  // Stripe
  STRIPE_SECRET_KEY: optional(),
  STRIPE_WEBHOOK_SECRET: optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optional(),

  // Voice service
  VOICE_SERVICE_API_KEY: optional(),
  NEXT_PUBLIC_VOICE_SERVICE_WS_URL: optional(),
})

export type Env = z.infer<typeof envSchema>

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env)
  if (result.success) return result.data

  console.warn("[env] Some environment variables are invalid; falling back to defaults:")
  for (const issue of result.error.issues) {
    console.warn(`  ${issue.path.join(".")}: ${issue.message}`)
  }
  // Re-parse with an empty object so defaults apply and bad values are dropped
  return envSchema.parse({})
}

export const env: Env = loadEnv()

// Derived feature flags — let the rest of the app branch on these instead of
// touching process.env directly.
export const features = {
  google: !!(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET),
  resend: !!env.RESEND_API_KEY,
  database: !!env.MONGODB_URI,
  authSecret: !!env.AUTH_SECRET,
  stripe: !!env.STRIPE_SECRET_KEY,
  voice: !!(env.DEEPGRAM_API_KEY && env.ELEVENLABS_API_KEY && env.OPENROUTER_API_KEY),
} as const

export const hasAnyAuthProvider = features.google || features.resend

/**
 * Lists missing env vars for a given feature so we can show a clear setup
 * message instead of a stack trace.
 */
export function missingFor(feature: keyof typeof features): string[] {
  switch (feature) {
    case "google":
      return [
        !env.AUTH_GOOGLE_ID && "AUTH_GOOGLE_ID",
        !env.AUTH_GOOGLE_SECRET && "AUTH_GOOGLE_SECRET",
      ].filter(Boolean) as string[]
    case "resend":
      return [!env.RESEND_API_KEY && "RESEND_API_KEY"].filter(Boolean) as string[]
    case "database":
      return [!env.MONGODB_URI && "MONGODB_URI"].filter(Boolean) as string[]
    case "authSecret":
      return [!env.AUTH_SECRET && "AUTH_SECRET"].filter(Boolean) as string[]
    case "stripe":
      return [!env.STRIPE_SECRET_KEY && "STRIPE_SECRET_KEY"].filter(Boolean) as string[]
    case "voice":
      return [
        !env.DEEPGRAM_API_KEY && "DEEPGRAM_API_KEY",
        !env.ELEVENLABS_API_KEY && "ELEVENLABS_API_KEY",
        !env.OPENROUTER_API_KEY && "OPENROUTER_API_KEY",
      ].filter(Boolean) as string[]
  }
}

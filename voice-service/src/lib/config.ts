import { config as loadDotenv } from "dotenv"
import { z } from "zod"

// Load .env explicitly. Node doesn't auto-load it the way Next.js does, and
// `tsx` doesn't either. In Docker the file isn't present and dotenv silently
// no-ops — env vars come from docker-compose's `env_file:` instead.
loadDotenv({ quiet: true })

const optional = (s: z.ZodType<string> = z.string().min(1)) =>
  z.preprocess((v) => (v === "" ? undefined : v), s.optional())

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  HOST: z.string().default("0.0.0.0"),
  LOG_LEVEL: z.string().default("info"),

  // Where the Next.js app lives — used for agent lookup, call lifecycle,
  // and tool execution.
  NEXT_API_URL: optional(z.url()),
  VOICE_SERVICE_API_KEY: optional(),

  // Vendor keys
  DEEPGRAM_API_KEY: optional(),
  ELEVENLABS_API_KEY: optional(),
  OPENROUTER_API_KEY: optional(),
  OPENROUTER_BASE_URL: z.string().default("https://openrouter.ai/api/v1"),
  LLM_MODEL: z.string().default("deepseek/deepseek-v4-flash"),
})

export type Config = z.infer<typeof schema>

function load(): Config {
  const result = schema.safeParse(process.env)
  if (result.success) return result.data
  console.warn("[config] Some env vars are invalid; falling back to defaults:")
  for (const issue of result.error.issues) {
    console.warn(`  ${issue.path.join(".")}: ${issue.message}`)
  }
  return schema.parse({})
}

export const config: Config = load()

export const features = {
  deepgram: !!config.DEEPGRAM_API_KEY,
  elevenlabs: !!config.ELEVENLABS_API_KEY,
  openrouter: !!config.OPENROUTER_API_KEY,
  nextApi: !!config.NEXT_API_URL && !!config.VOICE_SERVICE_API_KEY,
} as const

export const allRealtimeReady =
  features.deepgram && features.elevenlabs && features.openrouter

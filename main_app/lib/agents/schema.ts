import { z } from "zod"

import { DAYS_OF_WEEK } from "./templates"

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM")
  .default("09:00")

const dayHoursSchema = z.object({
  enabled: z.boolean().default(false),
  open: timeString,
  close: timeString,
})

export const businessHoursSchema = z
  .object(
    Object.fromEntries(
      DAYS_OF_WEEK.map(({ key }) => [key, dayHoursSchema]),
    ) as Record<(typeof DAYS_OF_WEEK)[number]["key"], typeof dayHoursSchema>,
  )

export const faqItemSchema = z.object({
  question: z.string().trim().min(1, "Question is required").max(300),
  answer: z.string().trim().min(1, "Answer is required").max(2000),
})

export const agentInputSchema = z.object({
  template: z.enum(["dental", "restaurant", "lead-qualifier", "custom"]),
  name: z.string().trim().min(1, "Bot name is required").max(60),
  businessName: z.string().trim().min(1, "Business name is required").max(120),
  businessHours: businessHoursSchema.optional(),
  greeting: z.string().trim().min(1, "Greeting is required").max(500),
  systemPrompt: z.string().trim().min(10, "System prompt is too short"),
  voiceId: z.string().trim().min(1, "Pick a voice"),
  faq: z.array(faqItemSchema).max(50).default([]),
  channels: z
    .object({
      browser: z.object({ enabled: z.boolean().default(true) }).default({ enabled: true }),
    })
    .default({ browser: { enabled: true } }),
})

export type AgentInput = z.infer<typeof agentInputSchema>

export const agentUpdateSchema = agentInputSchema.partial().extend({
  status: z.enum(["active", "paused"]).optional(),
})

export type AgentUpdateInput = z.infer<typeof agentUpdateSchema>

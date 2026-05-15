"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { isValidObjectId } from "mongoose"

import { requireUserId } from "@/lib/auth-guard"
import { connectMongoose } from "@/lib/db/connect"
import { Agent } from "@/lib/db/models"
import { agentInputSchema, agentUpdateSchema } from "@/lib/agents/schema"
import { generateSlugCandidates } from "@/lib/agents/slug"
import { getTemplate } from "@/lib/agents/templates"

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string; fields?: Record<string, string[]> }

async function findAvailableSlug(businessName: string): Promise<string> {
  const candidates = generateSlugCandidates(businessName)
  for (const slug of candidates) {
    const exists = await Agent.exists({ "channels.browser.publicSlug": slug })
    if (!exists) return slug
  }
  throw new Error("Couldn't reserve a public URL — please try a different business name.")
}

export async function createAgentAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId("/dashboard/agents/new")

  const parsed = agentInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: "Some fields look invalid — please review and try again.",
      fields: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    }
  }

  try {
    await connectMongoose()
  } catch (err) {
    console.warn("[agents.create] DB unavailable:", (err as Error).message)
    return {
      ok: false,
      error:
        "The database isn't configured. Add MONGODB_URI to your environment to save agents.",
    }
  }

  const data = parsed.data
  const template = getTemplate(data.template)
  const systemPrompt =
    data.systemPrompt && data.systemPrompt.trim().length > 0
      ? data.systemPrompt
      : template.buildSystemPrompt({
          botName: data.name,
          businessName: data.businessName,
          businessHours: data.businessHours,
        })

  try {
    const slug = await findAvailableSlug(data.businessName)
    const doc = await Agent.create({
      userId,
      name: data.name,
      template: data.template,
      businessName: data.businessName,
      businessHours: data.businessHours,
      faq: data.faq,
      voiceId: data.voiceId,
      greeting: data.greeting,
      systemPrompt,
      status: "active",
      channels: {
        browser: {
          enabled: data.channels.browser.enabled,
          publicSlug: slug,
        },
        phone: {
          enabled: false,
          provider: null,
        },
      },
    })

    revalidatePath("/dashboard")
    return { ok: true, data: { id: String(doc._id) } }
  } catch (err) {
    console.error("[agents.create] failed:", err)
    return {
      ok: false,
      error: (err as Error).message || "Failed to create agent.",
    }
  }
}

export async function createAgentAndRedirect(input: unknown): Promise<ActionResult<{ id: string }>> {
  const result = await createAgentAction(input)
  if (result.ok) {
    redirect(`/dashboard/agents/${result.data.id}`)
  }
  return result
}

async function loadOwnedAgent(agentId: string, userId: string) {
  if (!isValidObjectId(agentId)) return null
  return Agent.findOne({ _id: agentId, userId }).exec()
}

export async function updateAgentAction(
  agentId: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId(`/dashboard/agents/${agentId}`)
  const parsed = agentUpdateSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: "Some fields look invalid.",
      fields: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    }
  }

  try {
    await connectMongoose()
  } catch {
    return { ok: false, error: "Database unavailable." }
  }

  const doc = await loadOwnedAgent(agentId, userId)
  if (!doc) return { ok: false, error: "Agent not found." }

  const data = parsed.data
  if (data.name !== undefined) doc.set("name", data.name)
  if (data.businessName !== undefined) doc.set("businessName", data.businessName)
  if (data.businessHours !== undefined) doc.set("businessHours", data.businessHours)
  if (data.greeting !== undefined) doc.set("greeting", data.greeting)
  if (data.systemPrompt !== undefined) doc.set("systemPrompt", data.systemPrompt)
  if (data.voiceId !== undefined) doc.set("voiceId", data.voiceId)
  if (data.faq !== undefined) doc.set("faq", data.faq)
  if (data.template !== undefined) doc.set("template", data.template)
  if (data.status !== undefined) doc.set("status", data.status)
  if (data.channels?.browser) {
    doc.set("channels.browser.enabled", data.channels.browser.enabled)
  }

  await doc.save()
  revalidatePath(`/dashboard/agents/${agentId}`)
  revalidatePath("/dashboard")
  return { ok: true, data: { id: agentId } }
}

export async function toggleBrowserChannelAction(
  agentId: string,
  enabled: boolean,
): Promise<ActionResult<{ enabled: boolean }>> {
  const userId = await requireUserId(`/dashboard/agents/${agentId}`)

  try {
    await connectMongoose()
  } catch {
    return { ok: false, error: "Database unavailable." }
  }

  const doc = await loadOwnedAgent(agentId, userId)
  if (!doc) return { ok: false, error: "Agent not found." }

  doc.set("channels.browser.enabled", enabled)
  await doc.save()
  revalidatePath(`/dashboard/agents/${agentId}`)
  revalidatePath("/dashboard")
  return { ok: true, data: { enabled } }
}

export async function toggleAgentStatusAction(
  agentId: string,
  status: "active" | "paused",
): Promise<ActionResult<{ status: "active" | "paused" }>> {
  const userId = await requireUserId(`/dashboard/agents/${agentId}`)
  try {
    await connectMongoose()
  } catch {
    return { ok: false, error: "Database unavailable." }
  }
  const doc = await loadOwnedAgent(agentId, userId)
  if (!doc) return { ok: false, error: "Agent not found." }
  doc.set("status", status)
  await doc.save()
  revalidatePath(`/dashboard/agents/${agentId}`)
  revalidatePath("/dashboard")
  return { ok: true, data: { status } }
}

export async function deleteAgentAction(agentId: string): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId("/dashboard")
  try {
    await connectMongoose()
  } catch {
    return { ok: false, error: "Database unavailable." }
  }
  const doc = await loadOwnedAgent(agentId, userId)
  if (!doc) return { ok: false, error: "Agent not found." }
  await doc.deleteOne()
  revalidatePath("/dashboard")
  return { ok: true, data: { id: agentId } }
}

export async function deleteAgentAndRedirect(agentId: string): Promise<void> {
  const result = await deleteAgentAction(agentId)
  if (result.ok) redirect("/dashboard")
}

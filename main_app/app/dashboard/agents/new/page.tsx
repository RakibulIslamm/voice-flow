import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { AgentWizard } from "@/components/agents/agent-wizard"
import { fetchAvailableVoices } from "@/lib/agents/voices"
import { features, missingFor } from "@/lib/env"
import { SetupNotice } from "@/components/setup-notice"
import { requireUserId } from "@/lib/auth-guard"

export const dynamic = "force-dynamic"

export default async function NewAgentPage() {
  await requireUserId("/dashboard/agents/new")
  const { voices, source } = await fetchAvailableVoices()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3" /> Back to dashboard
        </Link>
        <h1 className="mt-2 font-heading text-4xl tracking-tight">
          New voice agent
        </h1>
        <p className="text-sm text-muted-foreground">
          Six steps. About a minute. We'll generate your public URL at the end.
        </p>
      </div>

      {!features.database ? (
        <SetupNotice
          title="Database isn't connected."
          body="You can fill out the wizard, but you won't be able to save the agent until MONGODB_URI is set."
          missing={missingFor("database")}
        />
      ) : null}

      <AgentWizard voices={voices} voiceSource={source} />
    </div>
  )
}

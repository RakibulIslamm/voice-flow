"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Switch } from "@/components/ui/switch"
import { toggleBrowserChannelAction } from "@/app/dashboard/agents/actions"

export function BrowserChannelToggle({
  agentId,
  initialEnabled,
}: {
  agentId: string
  initialEnabled: boolean
}) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(initialEnabled)
  const [, startTransition] = useTransition()

  function onChange(next: boolean) {
    const previous = enabled
    setEnabled(next)
    startTransition(async () => {
      const result = await toggleBrowserChannelAction(agentId, next)
      if (!result.ok) {
        setEnabled(previous)
        toast.error(result.error)
        return
      }
      toast.success(next ? "Browser channel enabled." : "Browser channel disabled.")
      router.refresh()
    })
  }

  return (
    <Switch
      checked={enabled}
      onCheckedChange={(v) => onChange(!!v)}
      aria-label="Toggle browser channel"
    />
  )
}

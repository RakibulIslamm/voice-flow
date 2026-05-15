"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { updateAgentAction } from "@/app/dashboard/agents/actions"
import {
  DAYS_OF_WEEK,
  TEMPLATES,
  type BusinessHours,
  type FaqItem,
  type Template,
  type TemplateId,
} from "@/lib/agents/templates"
import type { Voice } from "@/lib/agents/voices"

type SettingsState = {
  name: string
  businessName: string
  template: TemplateId
  greeting: string
  systemPrompt: string
  voiceId: string
  businessHours: BusinessHours
  faq: FaqItem[]
  status: "active" | "paused"
}

type Props = {
  agentId: string
  initial: SettingsState
  voices: Voice[]
  voiceSource: "live" | "default"
}

export function AgentSettingsForm({ agentId, initial, voices, voiceSource }: Props) {
  const router = useRouter()
  const [state, setState] = useState<SettingsState>(initial)
  const [isPending, startTransition] = useTransition()

  function update<K extends keyof SettingsState>(key: K, value: SettingsState[K]) {
    setState((s) => ({ ...s, [key]: value }))
  }

  function setHours(dayKey: string, patch: Partial<BusinessHours[string]>) {
    setState((s) => ({
      ...s,
      businessHours: {
        ...s.businessHours,
        [dayKey]: { ...s.businessHours[dayKey], ...patch },
      },
    }))
  }

  function setFaqItem(idx: number, patch: Partial<FaqItem>) {
    setState((s) => ({
      ...s,
      faq: s.faq.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }))
  }

  function addFaqItem() {
    setState((s) => ({ ...s, faq: [...s.faq, { question: "", answer: "" }] }))
  }

  function removeFaqItem(idx: number) {
    setState((s) => ({ ...s, faq: s.faq.filter((_, i) => i !== idx) }))
  }

  function regeneratePrompt() {
    const template: Template = TEMPLATES[state.template] ?? TEMPLATES.custom
    update(
      "systemPrompt",
      template.buildSystemPrompt({
        botName: state.name,
        businessName: state.businessName,
        businessHours: state.businessHours,
      }),
    )
    toast.success("Regenerated from template + business info.")
  }

  function save() {
    startTransition(async () => {
      const result = await updateAgentAction(agentId, {
        name: state.name.trim(),
        businessName: state.businessName.trim(),
        template: state.template,
        greeting: state.greeting.trim(),
        systemPrompt: state.systemPrompt,
        voiceId: state.voiceId,
        businessHours: state.businessHours,
        faq: state.faq.filter((f) => f.question.trim() && f.answer.trim()),
        status: state.status,
      })
      if (result.ok) {
        toast.success("Settings saved.")
        router.refresh()
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">Identity</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Bot name">
            <Input
              value={state.name}
              onChange={(e) => update("name", e.target.value)}
            />
          </Field>
          <Field label="Business name">
            <Input
              value={state.businessName}
              onChange={(e) => update("businessName", e.target.value)}
            />
          </Field>
          <Field label="Template">
            <Select
              value={state.template}
              onValueChange={(v) => update("template", v as TemplateId)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(TEMPLATES).map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select
              value={state.status}
              onValueChange={(v) => update("status", v as "active" | "paused")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">First message</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            rows={3}
            value={state.greeting}
            onChange={(e) => update("greeting", e.target.value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">Business hours</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border/60">
            {DAYS_OF_WEEK.map(({ key, label }) => {
              const h = state.businessHours[key]
              return (
                <div
                  key={key}
                  className="grid grid-cols-[100px_auto_1fr_1fr] items-center gap-3 py-2"
                >
                  <p className="text-sm font-medium">{label}</p>
                  <Switch
                    checked={h?.enabled ?? false}
                    onCheckedChange={(v) => setHours(key, { enabled: !!v })}
                  />
                  <Input
                    type="time"
                    value={h?.open ?? "09:00"}
                    disabled={!h?.enabled}
                    onChange={(e) => setHours(key, { open: e.target.value })}
                  />
                  <Input
                    type="time"
                    value={h?.close ?? "17:00"}
                    disabled={!h?.enabled}
                    onChange={(e) => setHours(key, { close: e.target.value })}
                  />
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="font-heading text-lg">Voice</CardTitle>
            {voiceSource === "default" ? (
              <p className="text-xs text-muted-foreground">
                Add ELEVENLABS_API_KEY for the full library.
              </p>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          <Select value={state.voiceId} onValueChange={(v) => update("voiceId", String(v ?? ""))}>
            <SelectTrigger>
              <SelectValue placeholder="Pick a voice" />
            </SelectTrigger>
            <SelectContent>
              {voices.map((v) => (
                <SelectItem key={v.voiceId} value={v.voiceId}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="font-heading text-lg">FAQ</CardTitle>
            <Button type="button" size="sm" variant="outline" onClick={addFaqItem}>
              <Plus /> Add
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {state.faq.length === 0 ? (
            <p className="text-sm text-muted-foreground">No FAQs yet.</p>
          ) : (
            <div className="space-y-3">
              {state.faq.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-lg border border-border/60 p-3"
                >
                  <Input
                    value={item.question}
                    onChange={(e) =>
                      setFaqItem(idx, { question: e.target.value })
                    }
                    placeholder="Question"
                  />
                  <Textarea
                    rows={2}
                    value={item.answer}
                    onChange={(e) =>
                      setFaqItem(idx, { answer: e.target.value })
                    }
                    placeholder="Answer"
                  />
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeFaqItem(idx)}
                    >
                      <Trash2 /> Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="font-heading text-lg">System prompt</CardTitle>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={regeneratePrompt}
            >
              Regenerate from template
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Textarea
            rows={16}
            value={state.systemPrompt}
            onChange={(e) => update("systemPrompt", e.target.value)}
            className="font-mono text-xs leading-relaxed"
          />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={isPending}>
          <Save /> {isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </div>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  )
}

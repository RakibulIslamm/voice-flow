"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Phone,
  Plus,
  Sparkles,
  Stethoscope,
  Trash2,
  UtensilsCrossed,
  Users,
  Wand2,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { VoicePreviewButton } from "@/components/voice-preview-button"
import { SetupNotice } from "@/components/setup-notice"
import { cn } from "@/lib/utils"
import { createAgentAction } from "@/app/dashboard/agents/actions"
import {
  type BusinessHours,
  DAYS_OF_WEEK,
  TEMPLATES,
  TEMPLATE_LIST,
  type FaqItem,
  type Template,
  type TemplateId,
  defaultBusinessHours,
} from "@/lib/agents/templates"
import type { Voice } from "@/lib/agents/voices"

const TEMPLATE_ICONS: Record<TemplateId, React.ComponentType<{ className?: string }>> = {
  dental: Stethoscope,
  restaurant: UtensilsCrossed,
  "lead-qualifier": Users,
  custom: Wand2,
}

const STEPS = [
  { key: "template", label: "Template" },
  { key: "business", label: "Business" },
  { key: "voice", label: "Voice & personality" },
  { key: "knowledge", label: "Knowledge" },
  { key: "prompt", label: "System prompt" },
  { key: "channels", label: "Channels" },
] as const

type StepKey = (typeof STEPS)[number]["key"]

type WizardState = {
  template: TemplateId
  name: string
  businessName: string
  businessHours: BusinessHours
  greeting: string
  voiceId: string
  faq: FaqItem[]
  systemPrompt: string
  systemPromptDirty: boolean
  channels: { browser: { enabled: boolean } }
}

function buildInitialState(initialTemplate: Template, voices: Voice[]): WizardState {
  return {
    template: initialTemplate.id,
    name: initialTemplate.defaultBotName,
    businessName: "",
    businessHours: defaultBusinessHours(),
    greeting: "",
    voiceId: voices[0]?.voiceId ?? "",
    faq: initialTemplate.defaultFaq.map((item) => ({ ...item })),
    systemPrompt: "",
    systemPromptDirty: false,
    channels: { browser: { enabled: true } },
  }
}

type Props = {
  voices: Voice[]
  voiceSource: "live" | "default"
}

export function AgentWizard({ voices, voiceSource }: Props) {
  const router = useRouter()
  const [stepIndex, setStepIndex] = useState(0)
  const [state, setState] = useState<WizardState>(() =>
    buildInitialState(TEMPLATES.dental, voices),
  )
  const [isPending, startTransition] = useTransition()
  const [serverError, setServerError] = useState<string | null>(null)

  const currentTemplate = TEMPLATES[state.template]
  const totalSteps = STEPS.length
  const stepKey: StepKey = STEPS[stepIndex].key

  // Auto-generated greeting and system prompt — until the user edits them.
  const computedGreeting = useMemo(
    () =>
      state.businessName
        ? currentTemplate.buildGreeting(state.businessName)
        : "",
    [state.businessName, currentTemplate],
  )

  const computedSystemPrompt = useMemo(
    () =>
      currentTemplate.buildSystemPrompt({
        botName: state.name || currentTemplate.defaultBotName,
        businessName: state.businessName || "[your business]",
        businessHours: state.businessHours,
      }),
    [
      state.name,
      state.businessName,
      state.businessHours,
      currentTemplate,
    ],
  )

  function setTemplate(id: TemplateId) {
    const template = TEMPLATES[id]
    setState((s) => ({
      ...s,
      template: id,
      name: template.defaultBotName,
      faq: template.defaultFaq.map((item) => ({ ...item })),
      systemPromptDirty: false,
      greeting: "",
    }))
  }

  function updateField<K extends keyof WizardState>(key: K, value: WizardState[K]) {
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
    setState((s) => ({
      ...s,
      faq: [...s.faq, { question: "", answer: "" }],
    }))
  }

  function removeFaqItem(idx: number) {
    setState((s) => ({ ...s, faq: s.faq.filter((_, i) => i !== idx) }))
  }

  function canAdvance(): { ok: boolean; reason?: string } {
    switch (stepKey) {
      case "template":
        return { ok: !!state.template }
      case "business":
        return state.businessName.trim()
          ? { ok: true }
          : { ok: false, reason: "Add a business name to continue." }
      case "voice":
        if (!state.name.trim()) return { ok: false, reason: "Bot name is required." }
        if (!state.voiceId) return { ok: false, reason: "Pick a voice." }
        if (!(state.greeting.trim() || computedGreeting))
          return { ok: false, reason: "Add a greeting." }
        return { ok: true }
      case "knowledge":
        return { ok: true }
      case "prompt": {
        const prompt = state.systemPromptDirty
          ? state.systemPrompt
          : computedSystemPrompt
        return prompt.trim().length >= 10
          ? { ok: true }
          : { ok: false, reason: "System prompt is too short." }
      }
      case "channels":
        return { ok: true }
    }
  }

  function goNext() {
    const check = canAdvance()
    if (!check.ok) {
      toast.warning(check.reason ?? "Please complete this step.")
      return
    }
    setStepIndex((i) => Math.min(i + 1, totalSteps - 1))
  }

  function goBack() {
    setStepIndex((i) => Math.max(i - 1, 0))
  }

  function submit() {
    const payload = {
      template: state.template,
      name: state.name.trim(),
      businessName: state.businessName.trim(),
      businessHours: state.businessHours,
      greeting: state.greeting.trim() || computedGreeting,
      systemPrompt: state.systemPromptDirty
        ? state.systemPrompt
        : computedSystemPrompt,
      voiceId: state.voiceId,
      faq: state.faq.filter((f) => f.question.trim() && f.answer.trim()),
      channels: state.channels,
    }

    setServerError(null)
    startTransition(async () => {
      const result = await createAgentAction(payload)
      if (result.ok) {
        toast.success("Agent created. Welcome aboard.")
        router.push(`/dashboard/agents/${result.data.id}`)
        router.refresh()
      } else {
        setServerError(result.error)
        toast.error(result.error)
      }
    })
  }

  return (
    <div className="space-y-8">
      <WizardHeader stepIndex={stepIndex} totalSteps={totalSteps} />

      {stepKey === "template" && (
        <TemplateStep selected={state.template} onSelect={setTemplate} />
      )}

      {stepKey === "business" && (
        <BusinessStep
          businessName={state.businessName}
          businessHours={state.businessHours}
          onBusinessName={(v) => updateField("businessName", v)}
          onHours={setHours}
        />
      )}

      {stepKey === "voice" && (
        <VoiceStep
          state={state}
          template={currentTemplate}
          computedGreeting={computedGreeting}
          voices={voices}
          voiceSource={voiceSource}
          onName={(v) => updateField("name", v)}
          onGreeting={(v) => updateField("greeting", v)}
          onVoice={(v) => updateField("voiceId", v)}
        />
      )}

      {stepKey === "knowledge" && (
        <KnowledgeStep
          faq={state.faq}
          onChangeItem={setFaqItem}
          onAdd={addFaqItem}
          onRemove={removeFaqItem}
        />
      )}

      {stepKey === "prompt" && (
        <PromptStep
          dirty={state.systemPromptDirty}
          value={state.systemPromptDirty ? state.systemPrompt : computedSystemPrompt}
          onEdit={(value) =>
            setState((s) => ({ ...s, systemPrompt: value, systemPromptDirty: true }))
          }
          onResetToTemplate={() =>
            setState((s) => ({ ...s, systemPrompt: "", systemPromptDirty: false }))
          }
        />
      )}

      {stepKey === "channels" && (
        <ChannelsStep
          browserEnabled={state.channels.browser.enabled}
          onBrowserToggle={(enabled) =>
            updateField("channels", { browser: { enabled } })
          }
        />
      )}

      {serverError ? (
        <p className="text-sm text-destructive">{serverError}</p>
      ) : null}

      <div className="flex items-center justify-between border-t border-border/40 pt-6">
        <Button
          type="button"
          variant="ghost"
          onClick={goBack}
          disabled={stepIndex === 0 || isPending}
        >
          <ArrowLeft /> Back
        </Button>
        {stepIndex < totalSteps - 1 ? (
          <Button type="button" onClick={goNext} disabled={isPending}>
            Continue <ArrowRight />
          </Button>
        ) : (
          <Button type="button" onClick={submit} disabled={isPending}>
            {isPending ? "Creating…" : "Create agent"}
            <Check />
          </Button>
        )}
      </div>
    </div>
  )
}

function WizardHeader({
  stepIndex,
  totalSteps,
}: {
  stepIndex: number
  totalSteps: number
}) {
  const progress = ((stepIndex + 1) / totalSteps) * 100
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <p className="text-muted-foreground">
          Step {stepIndex + 1} of {totalSteps}
        </p>
        <p className="font-medium">{STEPS[stepIndex].label}</p>
      </div>
      <Progress value={progress} className="h-1.5" />
      <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {STEPS.map((s, i) => (
          <li
            key={s.key}
            className={cn(
              "flex items-center gap-1",
              i === stepIndex && "text-foreground",
              i < stepIndex && "text-muted-foreground/80",
            )}
          >
            <span
              className={cn(
                "inline-flex size-4 items-center justify-center rounded-full border text-[10px]",
                i < stepIndex
                  ? "border-foreground/60 bg-foreground text-background"
                  : i === stepIndex
                    ? "border-foreground/60 text-foreground"
                    : "border-border text-muted-foreground",
              )}
            >
              {i < stepIndex ? <Check className="size-2.5" /> : i + 1}
            </span>
            {s.label}
            {i < STEPS.length - 1 ? <span className="opacity-40">·</span> : null}
          </li>
        ))}
      </ol>
    </div>
  )
}

function TemplateStep({
  selected,
  onSelect,
}: {
  selected: TemplateId
  onSelect: (id: TemplateId) => void
}) {
  return (
    <section className="space-y-4">
      <header>
        <h2 className="font-heading text-2xl tracking-tight">Pick a template</h2>
        <p className="text-sm text-muted-foreground">
          Templates pre-fill your prompt, FAQ, and tools. You can edit everything
          in the next steps.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {TEMPLATE_LIST.map((t) => {
          const Icon = TEMPLATE_ICONS[t.id]
          const active = selected === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect(t.id)}
              className={cn(
                "group flex flex-col gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:border-foreground/40",
                active
                  ? "border-foreground/60 bg-foreground/5"
                  : "border-border/60",
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex size-9 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
                  <Icon className="size-4" />
                </div>
                {active ? (
                  <Badge>
                    <Check className="size-3" /> Selected
                  </Badge>
                ) : null}
              </div>
              <div>
                <p className="font-heading text-lg tracking-tight">{t.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function BusinessStep({
  businessName,
  businessHours,
  onBusinessName,
  onHours,
}: {
  businessName: string
  businessHours: BusinessHours
  onBusinessName: (v: string) => void
  onHours: (dayKey: string, patch: Partial<BusinessHours[string]>) => void
}) {
  return (
    <section className="space-y-6">
      <header>
        <h2 className="font-heading text-2xl tracking-tight">
          Business information
        </h2>
        <p className="text-sm text-muted-foreground">
          Used in greetings, system prompts, and how the agent introduces itself.
        </p>
      </header>

      <div className="space-y-2">
        <Label htmlFor="businessName">Business name</Label>
        <Input
          id="businessName"
          value={businessName}
          onChange={(e) => onBusinessName(e.target.value)}
          placeholder="Northstar Dental"
          required
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Business hours</Label>
          <p className="text-xs text-muted-foreground">24-hour format</p>
        </div>
        <Card className="p-0">
          <div className="divide-y divide-border/60">
            {DAYS_OF_WEEK.map(({ key, label }) => {
              const h = businessHours[key]
              return (
                <div
                  key={key}
                  className="grid grid-cols-[100px_auto_1fr_1fr] items-center gap-3 px-4 py-3"
                >
                  <p className="text-sm font-medium">{label}</p>
                  <Switch
                    checked={h.enabled}
                    onCheckedChange={(enabled) =>
                      onHours(key, { enabled: !!enabled })
                    }
                    aria-label={`${label} open`}
                  />
                  <Input
                    type="time"
                    value={h.open}
                    disabled={!h.enabled}
                    onChange={(e) => onHours(key, { open: e.target.value })}
                  />
                  <Input
                    type="time"
                    value={h.close}
                    disabled={!h.enabled}
                    onChange={(e) => onHours(key, { close: e.target.value })}
                  />
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    </section>
  )
}

function VoiceStep({
  state,
  template,
  computedGreeting,
  voices,
  voiceSource,
  onName,
  onGreeting,
  onVoice,
}: {
  state: WizardState
  template: Template
  computedGreeting: string
  voices: Voice[]
  voiceSource: "live" | "default"
  onName: (v: string) => void
  onGreeting: (v: string) => void
  onVoice: (v: string) => void
}) {
  return (
    <section className="space-y-6">
      <header>
        <h2 className="font-heading text-2xl tracking-tight">
          Voice &amp; personality
        </h2>
        <p className="text-sm text-muted-foreground">
          Give your agent a name, a greeting, and a voice.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="botName">Bot name</Label>
          <Input
            id="botName"
            value={state.name}
            onChange={(e) => onName(e.target.value)}
            placeholder={template.defaultBotName}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="template-display">Template</Label>
          <Input
            id="template-display"
            value={template.name}
            disabled
            readOnly
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="greeting">First message</Label>
        <Textarea
          id="greeting"
          rows={3}
          value={state.greeting || computedGreeting}
          onChange={(e) => onGreeting(e.target.value)}
          placeholder={computedGreeting}
        />
        <p className="text-xs text-muted-foreground">
          What your agent says to start the conversation.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Voice</Label>
          {voiceSource === "default" ? (
            <p className="text-xs text-muted-foreground">
              Showing curated voices. Add ELEVENLABS_API_KEY for the full
              library &amp; live previews.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Live voices from your ElevenLabs account.
            </p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {voices.map((voice) => {
            const active = state.voiceId === voice.voiceId
            return (
              <div
                key={voice.voiceId}
                className={cn(
                  "rounded-xl border bg-card p-3 transition-colors",
                  active
                    ? "border-foreground/60 bg-foreground/5"
                    : "border-border/60",
                )}
              >
                <button
                  type="button"
                  onClick={() => onVoice(voice.voiceId)}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <div>
                    <p className="text-sm font-medium">{voice.name}</p>
                    {voice.description ? (
                      <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                        {voice.description}
                      </p>
                    ) : null}
                    {voice.labels ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {Object.entries(voice.labels)
                          .slice(0, 3)
                          .map(([k, v]) => (
                            <Badge key={k} variant="outline" className="text-[10px]">
                              {v}
                            </Badge>
                          ))}
                      </div>
                    ) : null}
                  </div>
                  {active ? (
                    <Check className="size-4 shrink-0 text-foreground" />
                  ) : null}
                </button>
                <div className="mt-2">
                  <VoicePreviewButton
                    previewUrl={voice.previewUrl}
                    voiceName={voice.name}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function KnowledgeStep({
  faq,
  onChangeItem,
  onAdd,
  onRemove,
}: {
  faq: FaqItem[]
  onChangeItem: (idx: number, patch: Partial<FaqItem>) => void
  onAdd: () => void
  onRemove: (idx: number) => void
}) {
  return (
    <section className="space-y-4">
      <header>
        <h2 className="font-heading text-2xl tracking-tight">Knowledge base</h2>
        <p className="text-sm text-muted-foreground">
          FAQ items the agent can reference. We pre-filled some based on your
          template — edit, add, or remove as needed.
        </p>
      </header>

      <div className="space-y-3">
        {faq.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-center">
              <p className="text-sm text-muted-foreground">No FAQs yet.</p>
            </CardContent>
          </Card>
        ) : (
          faq.map((item, idx) => (
            <Card key={idx} className="p-0">
              <CardContent className="space-y-3 p-4">
                <div className="space-y-1.5">
                  <Label htmlFor={`q-${idx}`}>Question</Label>
                  <Input
                    id={`q-${idx}`}
                    value={item.question}
                    onChange={(e) =>
                      onChangeItem(idx, { question: e.target.value })
                    }
                    placeholder="What are your hours?"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`a-${idx}`}>Answer</Label>
                  <Textarea
                    id={`a-${idx}`}
                    value={item.answer}
                    rows={3}
                    onChange={(e) =>
                      onChangeItem(idx, { answer: e.target.value })
                    }
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onRemove(idx)}
                  >
                    <Trash2 /> Remove
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}

        <Button type="button" variant="outline" onClick={onAdd}>
          <Plus /> Add FAQ
        </Button>
      </div>
    </section>
  )
}

function PromptStep({
  dirty,
  value,
  onEdit,
  onResetToTemplate,
}: {
  dirty: boolean
  value: string
  onEdit: (v: string) => void
  onResetToTemplate: () => void
}) {
  return (
    <section className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl tracking-tight">System prompt</h2>
          <p className="text-sm text-muted-foreground">
            Generated from the template + your business info. Tweak it if you
            want to — otherwise we'll keep regenerating it from your settings.
          </p>
        </div>
        {dirty ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetToTemplate}
          >
            <Sparkles /> Regenerate
          </Button>
        ) : null}
      </header>

      <Textarea
        rows={18}
        value={value}
        onChange={(e) => onEdit(e.target.value)}
        className="font-mono text-xs leading-relaxed"
      />
      {dirty ? (
        <p className="text-xs text-muted-foreground">
          You've edited this prompt — it won't auto-update from your business
          info anymore.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Untouched template prompt. Click to edit and we'll preserve your
          changes.
        </p>
      )}
    </section>
  )
}

function ChannelsStep({
  browserEnabled,
  onBrowserToggle,
}: {
  browserEnabled: boolean
  onBrowserToggle: (enabled: boolean) => void
}) {
  return (
    <section className="space-y-4">
      <header>
        <h2 className="font-heading text-2xl tracking-tight">Channels</h2>
        <p className="text-sm text-muted-foreground">
          Pick where your agent answers calls. You can add channels later.
        </p>
      </header>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="font-heading text-lg">
                Browser voice
              </CardTitle>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Visitors talk to your agent at <code className="font-mono">/talk/[slug]</code>{" "}
                — generated after you submit.
              </p>
            </div>
            <Switch
              checked={browserEnabled}
              onCheckedChange={(v) => onBrowserToggle(!!v)}
              aria-label="Toggle browser channel"
            />
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="font-heading text-lg">
                <span className="inline-flex items-center gap-2">
                  <Phone className="size-4 text-muted-foreground" />
                  Phone
                </span>
              </CardTitle>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Connect a phone number via Twilio Media Streams. Same agent,
                different channel.
              </p>
            </div>
            <Badge variant="outline">Coming soon</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <a
            href="/docs/phone-integration"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Read about the planned Twilio integration →
          </a>
        </CardContent>
      </Card>

      <SetupNotice
        title="Heads up — phone is on the roadmap."
        body="The architecture is channel-agnostic, so a Twilio adapter will plug in without changes to your agent. Ship browser first, add phone later."
      />
    </section>
  )
}

export type AgentConfig = {
  id: string
  userId: string
  name: string
  businessName: string
  template: "dental" | "restaurant" | "lead-qualifier" | "custom"
  greeting: string
  systemPrompt: string
  voiceId: string
  faq: { question: string; answer: string }[]
  tools: { name: string; description: string }[]
  channels: {
    browser: { enabled: boolean; slug?: string }
  }
}

export type ToolExecutionContext = {
  callId: string
  agentId: string
}

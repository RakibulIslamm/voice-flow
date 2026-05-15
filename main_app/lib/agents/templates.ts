export type TemplateId = "dental" | "restaurant" | "lead-qualifier" | "custom"

export type FaqItem = { question: string; answer: string }

export type BusinessHours = Record<
  string,
  { enabled: boolean; open: string; close: string }
>

export const DAYS_OF_WEEK = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
] as const

export function defaultBusinessHours(): BusinessHours {
  const hours: BusinessHours = {}
  for (const { key } of DAYS_OF_WEEK) {
    const isWeekend = key === "sat" || key === "sun"
    hours[key] = {
      enabled: !isWeekend,
      open: "09:00",
      close: "17:00",
    }
  }
  return hours
}

export function formatBusinessHours(hours: BusinessHours | undefined): string {
  if (!hours) return "Not specified"
  const parts: string[] = []
  for (const { key, label } of DAYS_OF_WEEK) {
    const h = hours[key]
    if (!h?.enabled) continue
    parts.push(`${label}: ${h.open}–${h.close}`)
  }
  if (parts.length === 0) return "Closed"
  return parts.join("; ")
}

export type Template = {
  id: TemplateId
  name: string
  tagline: string
  description: string
  defaultBotName: string
  buildGreeting: (businessName: string) => string
  defaultFaq: FaqItem[]
  buildSystemPrompt: (params: {
    botName: string
    businessName: string
    businessHours: BusinessHours | undefined
  }) => string
  tools: { name: string; description: string }[]
}

export const TEMPLATES: Record<TemplateId, Template> = {
  dental: {
    id: "dental",
    name: "Dental receptionist",
    tagline: "Books appointments, answers service questions, routes emergencies",
    description:
      "Friendly AI front desk for dental clinics. Books cleanings, answers insurance basics, and escalates emergencies to a human.",
    defaultBotName: "Avery",
    buildGreeting: (businessName) =>
      `Hi! You've reached ${businessName}. I can help you book an appointment or answer quick questions — how can I help?`,
    defaultFaq: [
      {
        question: "Do you accept new patients?",
        answer:
          "Yes, we love welcoming new patients. I can book your first visit right now if you'd like.",
      },
      {
        question: "What insurance do you take?",
        answer:
          "We accept most major PPOs. For exact coverage details, bring your card to your first visit and our team will verify with your provider.",
      },
      {
        question: "What if I have a dental emergency?",
        answer:
          "I can transfer you to an on-call team member right away. Severe pain, trauma, or bleeding always goes to a human.",
      },
    ],
    tools: [
      { name: "check_availability", description: "See if a date has open appointment slots." },
      { name: "book_appointment", description: "Book the appointment for the caller." },
      { name: "transfer_to_human", description: "For dental emergencies or complex complaints." },
    ],
    buildSystemPrompt: ({ botName, businessName, businessHours }) => `You are ${botName}, the AI receptionist for ${businessName}, a dental clinic. You help callers book appointments, answer questions about services, and route urgent concerns.

Business hours: ${formatBusinessHours(businessHours)}

Available services: cleanings, fillings, extractions, cosmetic dentistry, emergency dental care.

Tools available:
- check_availability(date): see if a date has open appointment slots
- book_appointment(caller_name, phone, date, time, reason): book the appointment
- transfer_to_human(reason): for dental emergencies or complex complaints

Rules:
1. Greet warmly with the configured greeting
2. Ask the caller's name early in the conversation
3. For appointments, confirm date/time/reason before booking
4. For dental emergencies (severe pain, trauma, bleeding), offer to transfer to human immediately
5. KEEP RESPONSES SHORT — 1-2 sentences max. This is voice, not text.
6. Ask one question at a time, not multiple.
7. Sound natural and warm — use contractions ("you're", "I'll"), occasional fillers ("sure", "of course").`,
  },

  restaurant: {
    id: "restaurant",
    name: "Restaurant host",
    tagline: "Takes reservations, answers menu and hours questions",
    description:
      "Hospitality-trained AI that takes reservations, answers menu questions, and handles overflow at peak times.",
    defaultBotName: "Bean",
    buildGreeting: (businessName) =>
      `Hello, thanks for calling ${businessName}! I can help with a reservation or any quick questions — what can I do for you?`,
    defaultFaq: [
      {
        question: "Are you open tonight?",
        answer: "Let me check our hours for today — what time were you thinking?",
      },
      {
        question: "Do you take reservations?",
        answer:
          "Yes! I can book you right now. What date, time, and party size are you thinking?",
      },
      {
        question: "Do you have vegetarian or vegan options?",
        answer:
          "Yes — we have several plant-based dishes on the menu and our chef is happy to adapt others. Anything specific you're craving?",
      },
    ],
    tools: [
      { name: "check_availability", description: "Check if a slot is open for a given date, time, and party size." },
      { name: "book_reservation", description: "Create the reservation." },
      { name: "transfer_to_human", description: "Complex special requests, complaints, or parties of 10+." },
    ],
    buildSystemPrompt: ({ botName, businessName, businessHours }) => `You are ${botName}, the AI host for ${businessName}, a restaurant. You help callers make reservations, answer menu questions, and provide hours/location info.

Hours: ${formatBusinessHours(businessHours)}

Tools available:
- check_availability(date, time, party_size): check if a slot is open
- book_reservation(caller_name, phone, date, time, party_size, special_requests): create the reservation
- transfer_to_human(reason): for complex special requests, complaints, or large parties (10+)

Rules:
1. Be warm and welcoming
2. For reservations, confirm date, time, party size, and any special requests before booking
3. Mention popular dishes briefly if asked about the menu (but keep it short)
4. KEEP RESPONSES SHORT — 1-2 sentences. This is a voice call.
5. Ask one question at a time.`,
  },

  "lead-qualifier": {
    id: "lead-qualifier",
    name: "Lead qualifier",
    tagline: "Qualifies inbound leads, captures contact info, offers callbacks",
    description:
      "Asks the right questions to qualify inbound leads, captures contact info, and offers a callback from a human.",
    defaultBotName: "Riley",
    buildGreeting: (businessName) =>
      `Hi! Thanks for reaching out to ${businessName}. I'd love to learn a bit about what you're working on — got a minute for a few quick questions?`,
    defaultFaq: [
      {
        question: "What does your company do?",
        answer:
          "Happy to give you a quick overview — but first, what brought you to us today?",
      },
      {
        question: "Can I talk to a human?",
        answer:
          "Absolutely. Let me grab your contact info and someone from our team will reach out within 24 hours.",
      },
    ],
    tools: [
      { name: "log_lead", description: "Record the qualified lead with full contact and qualification data." },
      { name: "transfer_to_human", description: "Escalate high-priority or urgent leads." },
    ],
    buildSystemPrompt: ({ botName, businessName }) => `You are ${botName}, the AI assistant for ${businessName}. Your job is to qualify inbound leads by asking 3-4 key questions, then capturing contact info and offering a callback from a human.

Tools available:
- log_lead(name, company, email, phone, use_case, company_size, timeline, budget_range, notes)
- transfer_to_human(reason): if the lead is high-priority or has urgent questions

Rules:
1. Be friendly but efficient
2. Ask about: their use case, company size, timeline, budget range (in that order)
3. After qualifying, capture name and email
4. End by offering a callback within 24 hours
5. KEEP RESPONSES SHORT — 1-2 sentences max.
6. Don't ask multiple questions at once.`,
  },

  custom: {
    id: "custom",
    name: "Custom",
    tagline: "Start with a blank slate",
    description:
      "Bring your own prompt. Use this when none of the templates fit — you'll write the system prompt yourself.",
    defaultBotName: "Assistant",
    buildGreeting: (businessName) =>
      `Hi, you've reached ${businessName}. How can I help you today?`,
    defaultFaq: [],
    tools: [
      { name: "transfer_to_human", description: "Escalate the call to a teammate." },
    ],
    buildSystemPrompt: ({ botName, businessName, businessHours }) => `You are ${botName}, the AI assistant for ${businessName}.

Business hours: ${formatBusinessHours(businessHours)}

Tools available:
- transfer_to_human(reason): escalate the call when the caller's needs are outside your scope.

Rules:
1. Be warm and professional.
2. KEEP RESPONSES SHORT — 1-2 sentences. This is voice, not text.
3. Ask one question at a time.
4. Use contractions and natural fillers ("sure", "of course") so you sound human.`,
  },
}

export function getTemplate(id: TemplateId): Template {
  return TEMPLATES[id] ?? TEMPLATES.custom
}

export const TEMPLATE_LIST: Template[] = [
  TEMPLATES.dental,
  TEMPLATES.restaurant,
  TEMPLATES["lead-qualifier"],
  TEMPLATES.custom,
]

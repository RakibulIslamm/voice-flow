import { Schema, model, models, type InferSchemaType, type Model } from "mongoose"

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, index: true },
    name: String,
    image: String,
    emailVerified: Date,
    plan: { type: String, enum: ["free", "pro"], default: "free" },
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "users" },
)

const faqItemSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false },
)

const agentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true },
    template: {
      type: String,
      enum: ["dental", "restaurant", "lead-qualifier", "custom"],
      required: true,
    },
    businessName: { type: String, required: true },
    businessHours: { type: Schema.Types.Mixed },
    faq: [faqItemSchema],
    voiceId: { type: String, required: true },
    greeting: { type: String, required: true },
    systemPrompt: { type: String, required: true },
    status: { type: String, enum: ["active", "paused"], default: "active" },

    channels: {
      browser: {
        enabled: { type: Boolean, default: true },
        publicSlug: { type: String, required: true, unique: true, index: true },
      },
      phone: {
        enabled: { type: Boolean, default: false },
        provider: { type: String, enum: ["twilio", "vonage", null], default: null },
        phoneNumber: String,
        providerConfig: Schema.Types.Mixed,
      },
    },

    createdAt: { type: Date, default: Date.now },
  },
  { collection: "agents" },
)

const transcriptTurnSchema = new Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false },
)

const toolCallSchema = new Schema(
  {
    name: String,
    input: Schema.Types.Mixed,
    output: Schema.Types.Mixed,
    timestamp: Date,
  },
  { _id: false },
)

const callSchema = new Schema(
  {
    agentId: { type: Schema.Types.ObjectId, ref: "Agent", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },

    channel: { type: String, enum: ["browser", "phone"], required: true },
    externalCallId: { type: String, required: true, unique: true, index: true },

    callerInfo: Schema.Types.Mixed,

    startedAt: { type: Date, default: Date.now },
    endedAt: Date,
    durationSeconds: Number,
    status: {
      type: String,
      enum: ["in-progress", "completed", "failed", "abandoned"],
      default: "in-progress",
    },

    transcript: [transcriptTurnSchema],
    toolCalls: [toolCallSchema],

    outcome: String,
    summary: String,
  },
  { collection: "calls" },
)

const captureSchema = new Schema(
  {
    callId: { type: Schema.Types.ObjectId, ref: "Call", required: true, index: true },
    agentId: { type: Schema.Types.ObjectId, ref: "Agent", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["appointment", "reservation", "lead", "callback-request"],
      required: true,
    },
    data: Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "captures" },
)

export type UserDoc = InferSchemaType<typeof userSchema>
export type AgentDoc = InferSchemaType<typeof agentSchema>
export type CallDoc = InferSchemaType<typeof callSchema>
export type CaptureDoc = InferSchemaType<typeof captureSchema>

export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema)
export const Agent: Model<AgentDoc> =
  (models.Agent as Model<AgentDoc>) ?? model<AgentDoc>("Agent", agentSchema)
export const Call: Model<CallDoc> =
  (models.Call as Model<CallDoc>) ?? model<CallDoc>("Call", callSchema)
export const Capture: Model<CaptureDoc> =
  (models.Capture as Model<CaptureDoc>) ?? model<CaptureDoc>("Capture", captureSchema)

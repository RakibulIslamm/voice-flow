import NextAuth, { type NextAuthConfig, type Session } from "next-auth"
import Google from "next-auth/providers/google"
import Resend from "next-auth/providers/resend"
import { MongoDBAdapter } from "@auth/mongodb-adapter"

import { env, features } from "@/lib/env"
import { getMongoClient } from "@/lib/db/mongo-client"

const DEV_FALLBACK_SECRET =
  "voiceflow-dev-only-fallback-secret-do-not-use-in-production"

const isProduction = env.NODE_ENV === "production"

const resolvedSecret = env.AUTH_SECRET ?? (isProduction ? undefined : DEV_FALLBACK_SECRET)

if (!env.AUTH_SECRET && !isProduction) {
  console.warn(
    "[auth] AUTH_SECRET is not set — using an insecure dev fallback. Generate one with `openssl rand -base64 32` and add AUTH_SECRET to .env.local before deploying.",
  )
}

if (!env.AUTH_SECRET && isProduction) {
  console.error(
    "[auth] AUTH_SECRET is required in production. Auth requests will fail until it is set.",
  )
}

const providers: NextAuthConfig["providers"] = []

if (features.google) {
  providers.push(
    Google({
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
    }),
  )
}

if (features.resend) {
  providers.push(
    Resend({
      apiKey: env.RESEND_API_KEY,
      from: env.RESEND_FROM_EMAIL,
    }),
  )
}

if (providers.length === 0 && !isProduction) {
  console.warn(
    "[auth] No auth providers configured. Set AUTH_GOOGLE_ID/SECRET or RESEND_API_KEY in .env.local to enable sign-in.",
  )
}

export const {
  handlers: { GET, POST },
  signIn,
  signOut,
  auth,
} = NextAuth({
  secret: resolvedSecret,
  // The adapter accepts a function so the Mongo connection is deferred until
  // the first auth request — the app boots without MONGODB_URI set.
  adapter: features.database
    ? MongoDBAdapter(getMongoClient, { databaseName: "voiceflow" })
    : undefined,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/sign-in",
  },
  providers,
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.id = user.id
      return token
    },
    async session({ session, token }) {
      if (token?.id && session.user) {
        session.user.id = token.id as string
      }
      return session
    },
  },
})

/**
 * Same as `auth()` but never throws — returns null when Auth.js can't run
 * (e.g. missing AUTH_SECRET in production, or any other init failure). Use
 * this in server components so a misconfigured environment renders a
 * sign-in redirect instead of a 500.
 */
export async function safeAuth(): Promise<Session | null> {
  try {
    return await auth()
  } catch (err) {
    console.warn("[auth] safeAuth caught:", (err as Error).message)
    return null
  }
}

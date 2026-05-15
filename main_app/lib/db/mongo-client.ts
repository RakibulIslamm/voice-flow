import { MongoClient } from "mongodb"

import { env } from "@/lib/env"
import { MissingDatabaseConfigError } from "@/lib/db/connect"

declare global {
  var mongoClientPromise: Promise<MongoClient> | undefined
}

/**
 * Returns a connected MongoClient lazily. The Auth.js MongoDB adapter accepts
 * a function for exactly this purpose — it only fires on first use, so the app
 * can still boot (and render the landing page) without MONGODB_URI set.
 */
export function getMongoClient(): Promise<MongoClient> {
  if (!env.MONGODB_URI) return Promise.reject(new MissingDatabaseConfigError())

  if (!global.mongoClientPromise) {
    global.mongoClientPromise = new MongoClient(env.MONGODB_URI).connect()
  }
  return global.mongoClientPromise
}

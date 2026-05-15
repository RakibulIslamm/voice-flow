import mongoose, { type Mongoose } from "mongoose"

import { env } from "@/lib/env"

type MongooseCache = {
  conn: Mongoose | null
  promise: Promise<Mongoose> | null
}

declare global {
  var mongooseCache: MongooseCache | undefined
}

const cache: MongooseCache = global.mongooseCache ?? { conn: null, promise: null }
if (!global.mongooseCache) global.mongooseCache = cache

export class MissingDatabaseConfigError extends Error {
  constructor() {
    super(
      "MONGODB_URI is not set. Add it to .env.local — see .env.example for the expected shape.",
    )
    this.name = "MissingDatabaseConfigError"
  }
}

export async function connectMongoose(): Promise<Mongoose> {
  if (cache.conn) return cache.conn
  if (!env.MONGODB_URI) throw new MissingDatabaseConfigError()

  if (!cache.promise) {
    cache.promise = mongoose.connect(env.MONGODB_URI, { bufferCommands: false })
  }

  try {
    cache.conn = await cache.promise
  } catch (err) {
    cache.promise = null
    throw err
  }

  return cache.conn
}

/**
 * Safe wrapper — returns null when the DB is unreachable or unconfigured,
 * so callers can render a degraded UI instead of crashing the route.
 */
export async function tryConnectMongoose(): Promise<Mongoose | null> {
  try {
    return await connectMongoose()
  } catch (err) {
    const isMissing = err instanceof MissingDatabaseConfigError
    console.warn(
      `[db] Mongoose connection unavailable: ${isMissing ? "MONGODB_URI not set" : (err as Error).message}`,
    )
    return null
  }
}

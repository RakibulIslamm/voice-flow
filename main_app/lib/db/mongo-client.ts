import { MongoClient } from "mongodb"

const MONGODB_URI = process.env.MONGODB_URI

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is not defined in environment variables")
}

declare global {
  var mongoClientPromise: Promise<MongoClient> | undefined
}

const clientPromise: Promise<MongoClient> =
  global.mongoClientPromise ?? new MongoClient(MONGODB_URI).connect()

if (process.env.NODE_ENV !== "production") {
  global.mongoClientPromise = clientPromise
}

export default clientPromise

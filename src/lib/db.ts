import mongoose from "mongoose";
import { getEnv } from "@/lib/env";
import { User } from "@/models/User";
import { Event } from "@/models/Event";
import { Registration } from "@/models/Registration";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

// Cached on globalThis so Next.js hot reloads reuse one connection instead of
// opening a new pool on every module re-evaluation.
const globalForMongoose = globalThis as typeof globalThis & {
  __mongooseCache?: MongooseCache;
};

const cache: MongooseCache = globalForMongoose.__mongooseCache ?? {
  conn: null,
  promise: null,
};
globalForMongoose.__mongooseCache = cache;

/**
 * Builds every index (including the partial unique index on registrations)
 * before the app relies on them for correctness.
 */
export async function ensureIndexes() {
  await Promise.all([User.init(), Event.init(), Registration.init()]);
}

export async function connectDB(uri?: string): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  if (!cache.promise) {
    const target = uri ?? getEnv().MONGODB_URI;
    cache.promise = mongoose
      .connect(target, { bufferCommands: false })
      .then(async (m) => {
        await ensureIndexes();
        return m;
      })
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}

export async function disconnectDB() {
  if (cache.conn || cache.promise) {
    await mongoose.disconnect();
  }
  cache.conn = null;
  cache.promise = null;
}

import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import mongoose from "mongoose";

const mongoUri = inject("mongoUri");

// Route handlers read configuration through getEnv(); point it at the test DB.
process.env.MONGODB_URI = mongoUri;
process.env.JWT_SECRET = "test-secret-that-is-definitely-at-least-32-characters";
process.env.SESSION_COOKIE_NAME = "event_session";
process.env.SESSION_TTL_HOURS = "1";

beforeAll(async () => {
  const dbName = new URL(mongoUri.replace(/^mongodb(\+srv)?:\/\//, "http://")).pathname.slice(1);
  if (!dbName || !/test/i.test(dbName)) {
    throw new Error(
      `Refusing to run tests against database "${dbName}". Use a separate test database name containing "test".`,
    );
  }
  const { connectDB, ensureIndexes } = await import("@/lib/db");
  await connectDB(mongoUri);
  // Indexes (especially the partial unique index) must exist before tests rely on them.
  await ensureIndexes();
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  const { disconnectDB } = await import("@/lib/db");
  await disconnectDB();
});

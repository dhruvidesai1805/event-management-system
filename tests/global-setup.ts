import "dotenv/config";
import type { TestProject } from "vitest/node";
import { MongoMemoryReplSet } from "mongodb-memory-server";

let replSet: MongoMemoryReplSet | null = null;

/**
 * Uses MONGODB_URI_TEST when provided (e.g. the Docker replica set),
 * otherwise starts a throwaway single-node in-memory replica set so tests
 * can run with no external services. Either way transactions are available.
 */
export async function setup(project: TestProject) {
  let uri = process.env.MONGODB_URI_TEST?.trim();
  if (!uri) {
    replSet = await MongoMemoryReplSet.create({
      binary: { version: "7.0.14" },
      replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    await replSet.waitUntilRunning();
    uri = replSet.getUri("event_app_test");
  }
  project.provide("mongoUri", uri);
}

export async function teardown() {
  await replSet?.stop();
}

declare module "vitest" {
  export interface ProvidedContext {
    mongoUri: string;
  }
}

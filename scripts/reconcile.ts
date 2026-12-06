/**
 * Integrity safety net for the denormalized registeredCount counter.
 *
 *   npm run reconcile          report drift only
 *   npm run reconcile -- --fix rewrite drifted counters from real data
 *
 * Normally this reports nothing: registrationService only ever changes the
 * counter inside the same transaction as the registration it reflects.
 */
import "dotenv/config";
import { connectDB, disconnectDB } from "@/lib/db";
import { Event } from "@/models/Event";
import { Registration } from "@/models/Registration";

async function main() {
  const fix = process.argv.includes("--fix");
  await connectDB();

  const actual = await Registration.aggregate<{ _id: unknown; count: number }>([
    { $match: { status: "active" } },
    { $group: { _id: "$eventId", count: { $sum: 1 } } },
  ]);
  const actualByEvent = new Map(actual.map((a) => [String(a._id), a.count]));

  const events = await Event.find({}, { title: 1, registeredCount: 1, capacity: 1 }).lean();
  const drift = events
    .map((e) => ({
      id: e._id.toString(),
      title: e.title,
      stored: e.registeredCount,
      actual: actualByEvent.get(e._id.toString()) ?? 0,
      capacity: e.capacity,
    }))
    .filter((e) => e.stored !== e.actual);

  console.log(`Checked ${events.length} events.`);
  if (drift.length === 0) {
    console.log("No drift: every registeredCount matches its active registrations.");
    return;
  }

  console.log(`Found ${drift.length} event(s) with drift:`);
  console.table(drift);
  const overCapacity = drift.filter((d) => d.actual > d.capacity);
  if (overCapacity.length) {
    console.warn(
      `WARNING: ${overCapacity.length} event(s) have more active registrations than capacity.`,
    );
  }

  if (!fix) {
    console.log("Run with --fix to correct them.");
    process.exitCode = 1;
    return;
  }
  for (const d of drift) {
    await Event.updateOne({ _id: d.id }, { $set: { registeredCount: d.actual } });
  }
  console.log(`Fixed ${drift.length} event(s).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { isValidTimeZone } from "@/lib/time";

export const EVENT_STATUSES = ["draft", "published", "canceled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

const eventSchema = new Schema(
  {
    organizerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    description: { type: String, required: true, trim: true, minlength: 1, maxlength: 5000 },
    startsAt: { type: Date, required: true },
    timeZone: {
      type: String,
      required: true,
      validate: { validator: isValidTimeZone, message: "Invalid IANA time zone" },
    },
    location: { type: String, required: true, trim: true, minlength: 1, maxlength: 250 },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Capacity must be an integer" },
    },
    status: { type: String, enum: EVENT_STATUSES, default: "draft", required: true },
    // Denormalized counter. Only registrationService changes it, inside a transaction.
    registeredCount: { type: Number, default: 0, min: 0, required: true },
  },
  { timestamps: true },
);

eventSchema.index({ status: 1, startsAt: 1 });
eventSchema.index({ organizerId: 1, startsAt: -1 });

export type EventDoc = InferSchemaType<typeof eventSchema> & { _id: mongoose.Types.ObjectId };

export const Event: Model<EventDoc> =
  (mongoose.models.Event as Model<EventDoc>) ?? mongoose.model<EventDoc>("Event", eventSchema);

import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const REGISTRATION_STATUSES = ["active", "canceled"] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

const registrationSchema = new Schema(
  {
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: REGISTRATION_STATUSES, default: "active", required: true },
    canceledAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The database itself refuses a second *active* registration for the same
// user and event. Canceled rows are excluded so history can be kept and the
// user can register again later.
registrationSchema.index(
  { eventId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { status: "active" } },
);
registrationSchema.index({ userId: 1, status: 1, createdAt: -1 });
registrationSchema.index({ eventId: 1, status: 1, createdAt: 1 });

export type RegistrationDoc = InferSchemaType<typeof registrationSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

export const Registration: Model<RegistrationDoc> =
  (mongoose.models.Registration as Model<RegistrationDoc>) ??
  mongoose.model<RegistrationDoc>("Registration", registrationSchema);

import mongoose from 'mongoose';

export const REGISTRATION_STATUS = { REGISTERED: 'REGISTERED', CANCELLED: 'CANCELLED' } as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUS)[keyof typeof REGISTRATION_STATUS];

/** A member's place at an event that requires registration. */
export interface EventRegistrationDocument extends mongoose.Document {
  event: mongoose.Types.ObjectId;
  member: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  status: RegistrationStatus;
  registeredAt: Date;
  cancelledAt?: Date;
  district?: mongoose.Types.ObjectId;
  unit?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const eventRegistrationSchema = new mongoose.Schema<EventRegistrationDocument>(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: Object.values(REGISTRATION_STATUS),
      default: REGISTRATION_STATUS.REGISTERED,
    },
    registeredAt: { type: Date, default: Date.now },
    cancelledAt: { type: Date },
    district: { type: mongoose.Schema.Types.ObjectId, ref: 'District', index: true },
    unit: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit' },
  },
  { timestamps: true, collection: 'event_registrations' },
);

// One registration record per member and event; cancelling flips its status.
eventRegistrationSchema.index({ event: 1, member: 1 }, { unique: true });
eventRegistrationSchema.index({ event: 1, status: 1 });

export const EventRegistrationModel = mongoose.model<EventRegistrationDocument>(
  'EventRegistration',
  eventRegistrationSchema,
);
